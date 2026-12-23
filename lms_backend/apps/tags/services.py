from collections import defaultdict
from typing import List, Optional

from django.core.exceptions import ValidationError
from django.db.models import Count, F, IntegerField, Max, OuterRef, Q, Subquery
from django.db.models.functions import Coalesce
from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.activity_logs.decorators import log_content_action, log_operation
from apps.knowledge.models import Knowledge
from apps.knowledge.selectors import get_knowledge_queryset
from apps.questions.models import Question
from core.base_service import BaseService
from core.exceptions import BusinessError, ErrorCodes

from .models import Tag, TagCategory


_UNSET = object()


def _tag_type_log_description(ctx: dict) -> str:
    return ctx['result'].get_tag_type_display()


def _reorder_spaces_log_description(ctx: dict) -> str:
    return f'{len(ctx["ordered_tag_ids"])} 个空间标签'


def _merge_tags_log_description(ctx: dict) -> str:
    return f'{len(ctx["source_tag_ids"])} 个标签合并为《{ctx["result"].name}》'


def _reorder_categories_log_description(ctx: dict) -> str:
    return f'{len(ctx["ordered_category_ids"])} 个标签分组'


def _bulk_set_category_log_description(ctx: dict) -> str:
    return f'已移动 {ctx["result"]} 个标签'


def _count_by_fk_subquery(model, fk_field: str) -> Subquery:
    return Subquery(
        model.objects.filter(**{fk_field: OuterRef('pk')})
        .values(fk_field)
        .annotate(c=Count('pk'))
        .values('c')[:1],
        output_field=IntegerField(),
    )


class TagCategoryService(BaseService):
    def list(self):
        return TagCategory.objects.order_by('sort_order', 'id')

    @staticmethod
    def _validate_name(raw_name: Optional[str], *, exclude_id: Optional[int] = None) -> str:
        name = (raw_name or '').strip()
        if not name:
            raise BusinessError(code=ErrorCodes.VALIDATION_ERROR, message='分类名称不能为空')
        qs = TagCategory.objects.filter(name=name)
        if exclude_id is not None:
            qs = qs.exclude(pk=exclude_id)
        if qs.exists():
            raise BusinessError(code=ErrorCodes.VALIDATION_ERROR, message='同名标签分类已存在')
        return name

    @transaction.atomic
    @log_operation(
        'tag_management',
        'create_tag_category',
        '新建标签分组',
        target_type='tag_category',
        target_title_template='{result.name}',
        group='标签管理',
        label='新建标签分组',
    )
    def create(self, data: dict) -> TagCategory:
        name = self._validate_name(data.get('name'))
        sort_order = data.get('sort_order')
        if sort_order is None:
            sort_order = (TagCategory.objects.aggregate(max_order=Max('sort_order'))['max_order'] or 0) + 1
        return TagCategory.objects.create(name=name, sort_order=sort_order)

    @transaction.atomic
    @log_operation(
        'tag_management',
        'update_tag_category',
        '更新标签分组',
        target_type='tag_category',
        target_title_template='{result.name}',
        group='标签管理',
        label='更新标签分组',
    )
    def update(self, pk: int, data: dict) -> TagCategory:
        category = TagCategory.objects.filter(pk=pk).first()
        self.validate_not_none(category, f'标签分类 {pk} 不存在')
        if 'name' in data:
            name = self._validate_name(data.get('name'), exclude_id=category.pk)
            if category.name == '所属系统' and name != category.name:
                raise BusinessError(code=ErrorCodes.INVALID_OPERATION, message='知识文档目录依赖“所属系统”分组，无法重命名')
            category.name = name
        if data.get('sort_order') is not None:
            category.sort_order = data['sort_order']
        category.save()
        return category

    @transaction.atomic
    @log_operation(
        'tag_management',
        'delete_tag_category',
        '删除标签分组',
        target_type='tag_category',
        target_title_template='{result.name}',
        group='标签管理',
        label='删除标签分组',
    )
    def delete(self, pk: int) -> TagCategory:
        category = TagCategory.objects.filter(pk=pk).first()
        self.validate_not_none(category, f'标签分类 {pk} 不存在')
        category.delete()
        return category

    @transaction.atomic
    @log_operation(
        'tag_management',
        'reorder_tag_categories',
        _reorder_categories_log_description,
        group='标签管理',
        label='调整标签分组顺序',
    )
    def reorder(self, ordered_category_ids: List[int]) -> None:
        current_ids = list(TagCategory.objects.values_list('id', flat=True))
        if (
            not ordered_category_ids
            or len(set(ordered_category_ids)) != len(ordered_category_ids)
            or set(ordered_category_ids) != set(current_ids)
        ):
            raise BusinessError(code=ErrorCodes.VALIDATION_ERROR, message='必须提交完整且不重复的标签分类顺序')
        by_id = TagCategory.objects.in_bulk(ordered_category_ids)
        ordered = [by_id[cid] for cid in ordered_category_ids]
        for index, category in enumerate(ordered, start=1):
            category.sort_order = index
        TagCategory.objects.bulk_update(ordered, ['sort_order'])


class TagService(BaseService):
    def list(
        self,
        *,
        tag_type=None,
        search=None,
        category_id=None,
        used_by=None,
        space_tag_id=None,
        tag_ids=None,
        knowledge_search=None,
        used_only=False,
        include_usage=False,
        limit=None,
    ):
        queryset = Tag.objects.select_related('category')
        if tag_type:
            queryset = queryset.filter(tag_type=tag_type)
        if category_id == 0:
            queryset = queryset.filter(category__isnull=True)
        elif category_id is not None:
            queryset = queryset.filter(category_id=category_id)
        if used_by == 'knowledge':
            if used_only or space_tag_id is not None or tag_ids or knowledge_search:
                space_scope = (
                    Knowledge.objects.filter(space_tag_id=space_tag_id)
                    if space_tag_id is not None
                    else Knowledge.objects.all()
                )
                scoped_tag_ids = queryset.filter(knowledge_items__in=space_scope).values('id')
                base_qs = queryset.filter(Q(id__in=scoped_tag_ids) | Q(id__in=tag_ids or []))
                if search:
                    base_qs = base_qs.filter(name__icontains=search)

                selected_by_cat: dict[int, list[int]] = defaultdict(list)
                if tag_ids:
                    for tid, cat_id in Tag.objects.filter(id__in=tag_ids).values_list('id', 'category_id'):
                        if cat_id is not None:
                            selected_by_cat[cat_id].append(tid)

                def _annotate_tags(sub_qs, active_tids):
                    matched_ids = get_knowledge_queryset(
                        filters={'space_tag_id': space_tag_id, 'tag_ids': active_tids or None},
                        search=knowledge_search,
                        ordering=None,
                    ).values('id')
                    return list(
                        sub_qs.annotate(
                            knowledge_count=Count(
                                'knowledge_items',
                                filter=Q(knowledge_items__id__in=matched_ids),
                                distinct=True,
                            )
                        )
                    )

                if not selected_by_cat:
                    result = _annotate_tags(base_qs, tag_ids)
                else:
                    # 同空间内保持全部标签位置不动，按“排除本分类条件”计算各标签实时数量
                    selected_cat_ids = list(selected_by_cat.keys())
                    result = _annotate_tags(base_qs.exclude(category_id__in=selected_cat_ids), tag_ids)
                    for cat_id, cat_tids in selected_by_cat.items():
                        other_tids = [tid for tid in (tag_ids or []) if tid not in cat_tids]
                        result.extend(_annotate_tags(base_qs.filter(category_id=cat_id), other_tids))

                result.sort(
                    key=lambda t: (
                        t.category.sort_order if t.category_id else 999999,
                        t.category_id or 0,
                        t.name,
                    )
                )
                return result[:limit] if limit is not None else result
        elif used_by == 'question':
            if used_only or space_tag_id is not None:
                from apps.authorization.engine import get_engine

                question_scope = get_engine(self.request).scope_filter(
                    'questions.view_question',
                    base_queryset=Question.objects.all(),
                )
                if space_tag_id is not None:
                    question_scope = question_scope.filter(space_tag_id=space_tag_id)
                scoped_tag_ids = queryset.filter(question_items__in=question_scope).values('id')
                queryset = queryset.filter(Q(id__in=scoped_tag_ids) | Q(id__in=tag_ids or [])).distinct()
        elif space_tag_id is not None:
            queryset = queryset.filter(knowledge_items__space_tag_id=space_tag_id).distinct()
        if search:
            queryset = queryset.filter(name__icontains=search)
        if include_usage and used_by is None and space_tag_id is None and tag_type in {'TAG', 'SPACE'}:
            if tag_type == 'TAG':
                knowledge_count_sq = _count_by_fk_subquery(Knowledge.tags.through, 'tag_id')
                question_count_sq = _count_by_fk_subquery(Question.tags.through, 'tag_id')
            else:
                knowledge_count_sq = _count_by_fk_subquery(Knowledge, 'space_tag_id')
                question_count_sq = _count_by_fk_subquery(Question, 'space_tag_id')
            queryset = queryset.annotate(
                usage_count=Coalesce(knowledge_count_sq, 0) + Coalesce(question_count_sq, 0),
            )
        if tag_type == 'SPACE':
            ordered = queryset.order_by('sort_order', 'name')
        else:
            ordered = queryset.order_by(
                F('category__sort_order').asc(nulls_last=True),
                'category_id',
                'name',
            )
        return ordered[:limit] if limit is not None else ordered

    @transaction.atomic
    @log_content_action(
        'tag',
        'create',
        _tag_type_log_description,
        group='标签管理',
        label='创建标签',
    )
    def create(self, data: dict) -> Tag:
        data = dict(data)
        data['name'] = data['name'].strip()
        tag_type = data['tag_type']
        allow_reuse = data.pop('allow_reuse', True)
        raw_category_id = data.pop('category_id', None)
        category_id = None
        if tag_type == 'TAG' and raw_category_id is not None:
            category_id = self._resolve_category_id_or_error(raw_category_id)
        data['category_id'] = category_id

        if tag_type == 'SPACE':
            if data.get('sort_order') is None:
                data['sort_order'] = self._next_space_sort_order()
        else:
            data['sort_order'] = 0

        existing = Tag.objects.select_related('category').filter(name=data['name'], tag_type=tag_type).first()
        if existing:
            return self._resolve_existing_on_create(
                existing=existing,
                tag_type=tag_type,
                category_id=category_id,
                allow_reuse=allow_reuse,
            )

        try:
            tag = Tag.objects.create(**data)
            return Tag.objects.select_related('category').get(pk=tag.pk)
        except (ValidationError, IntegrityError) as error:
            existing_after_conflict = Tag.objects.select_related('category').filter(name=data['name'], tag_type=tag_type).first()
            if existing_after_conflict:
                return self._resolve_existing_on_create(
                    existing=existing_after_conflict,
                    tag_type=tag_type,
                    category_id=category_id,
                    allow_reuse=allow_reuse,
                )
            self._raise_validation_error(error if isinstance(error, ValidationError) else ValidationError(str(error)))

    @transaction.atomic
    @log_content_action(
        'tag',
        'update',
        _tag_type_log_description,
        group='标签管理',
        label='更新标签',
    )
    def update(self, pk: int, data: dict) -> Tag:
        tag = Tag.objects.select_related('category').filter(pk=pk).first()
        self.validate_not_none(tag, f'标签 {pk} 不存在')
        data = dict(data)

        next_tag_type = data.get('tag_type', tag.tag_type)
        if next_tag_type not in {'SPACE', 'TAG'}:
            raise BusinessError(
                code=ErrorCodes.VALIDATION_ERROR,
                message='无效的标签类型',
            )

        if 'name' in data:
            data['name'] = data['name'].strip()
            duplicate = Tag.objects.filter(
                name=data['name'],
                tag_type=next_tag_type,
            ).exclude(pk=tag.pk).exists()
            if duplicate:
                raise BusinessError(
                    code=ErrorCodes.VALIDATION_ERROR,
                    message='同类型下标签名称已存在',
                )

        if next_tag_type == 'SPACE':
            self._apply_space_fields(tag, data)
        else:
            self._apply_tag_fields(tag, data)

        original_tag_type = tag.tag_type
        tag.tag_type = next_tag_type

        if tag.tag_type == 'SPACE':
            if original_tag_type != 'SPACE' and 'sort_order' not in data:
                tag.sort_order = self._next_space_sort_order(exclude_id=tag.id)
        elif tag.sort_order != 0:
            tag.sort_order = 0

        try:
            tag.save()
        except ValidationError as error:
            self._raise_validation_error(error)

        if original_tag_type != next_tag_type:
            if next_tag_type == 'SPACE':
                self._migrate_tag_relations_to_space(tag)
            else:
                self._migrate_space_relations_to_tag(tag)
        return Tag.objects.select_related('category').get(pk=tag.pk)

    @transaction.atomic
    @log_operation(
        'tag_management',
        'reorder_spaces',
        _reorder_spaces_log_description,
        group='标签管理',
        label='调整空间标签顺序',
    )
    def reorder_spaces(self, ordered_tag_ids: List[int]) -> None:
        if not ordered_tag_ids:
            raise BusinessError(
                code=ErrorCodes.VALIDATION_ERROR,
                message='空间标签顺序不能为空',
            )

        if len(set(ordered_tag_ids)) != len(ordered_tag_ids):
            raise BusinessError(
                code=ErrorCodes.VALIDATION_ERROR,
                message='空间标签顺序不能重复',
            )

        current_space_ids = list(
            Tag.objects.filter(tag_type='SPACE').values_list('id', flat=True)
        )
        if set(ordered_tag_ids) != set(current_space_ids):
            raise BusinessError(
                code=ErrorCodes.VALIDATION_ERROR,
                message='必须提交完整的空间标签顺序',
            )

        tags_by_id = Tag.objects.in_bulk(ordered_tag_ids)
        ordered_tags = [tags_by_id[tag_id] for tag_id in ordered_tag_ids]
        for index, tag in enumerate(ordered_tags, start=1):
            tag.sort_order = index
        Tag.objects.bulk_update(ordered_tags, ['sort_order'])

    @transaction.atomic
    @log_operation(
        'tag_management',
        'bulk_set_tag_category',
        _bulk_set_category_log_description,
        group='标签管理',
        label='批量移动标签分组',
    )
    def bulk_set_category(self, tag_ids: List[int], category_id: Optional[int]) -> int:
        resolved_category_id = self._resolve_category_id_or_error(category_id)
        return Tag.objects.filter(id__in=tag_ids, tag_type='TAG').update(
            category_id=resolved_category_id,
            updated_at=timezone.now(),
        )

    @transaction.atomic
    @log_operation(
        'tag_management',
        'merge_tags',
        _merge_tags_log_description,
        target_type='tag',
        target_title_template='{result.name}',
        group='标签管理',
        label='合并标签',
    )
    def merge(self, source_tag_ids: List[int], merged_name: str, category_id=_UNSET) -> Tag:
        normalized_source_ids = [tag_id for tag_id in source_tag_ids if tag_id]
        if len(normalized_source_ids) < 2:
            raise BusinessError(
                code=ErrorCodes.VALIDATION_ERROR,
                message='至少选择两个标签才能合并',
            )

        tags_by_id = Tag.objects.in_bulk(normalized_source_ids)
        missing_ids = [tag_id for tag_id in normalized_source_ids if tag_id not in tags_by_id]
        if missing_ids:
            raise BusinessError(
                code=ErrorCodes.RESOURCE_NOT_FOUND,
                message=f'标签 {missing_ids[0]} 不存在',
            )

        ordered_tags = [tags_by_id[tag_id] for tag_id in normalized_source_ids]
        tag_types = {tag.tag_type for tag in ordered_tags}
        if len(tag_types) != 1:
            raise BusinessError(
                code=ErrorCodes.VALIDATION_ERROR,
                message='仅支持同类型标签合并，请先改类型',
            )

        merged_name = merged_name.strip()
        if not merged_name:
            raise BusinessError(
                code=ErrorCodes.VALIDATION_ERROR,
                message='合并后的标签名称不能为空',
            )

        existing_conflict = Tag.objects.filter(
            name=merged_name,
            tag_type=ordered_tags[0].tag_type,
        ).exclude(id__in=normalized_source_ids).first()
        if existing_conflict:
            raise BusinessError(
                code=ErrorCodes.VALIDATION_ERROR,
                message='合并后的标签名称已存在',
            )

        target = next((tag for tag in ordered_tags if tag.name == merged_name), ordered_tags[0])
        source_tags = [tag for tag in ordered_tags if tag.id != target.id]

        if target.tag_type == 'TAG':
            if category_id is not _UNSET:
                resolved_category_id = self._resolve_category_id_or_error(category_id)
            else:
                resolved_category_id = target.category_id or next(
                    (tag.category_id for tag in ordered_tags if tag.category_id is not None),
                    None,
                )
        else:
            resolved_category_id = None

        if target.tag_type == 'SPACE':
            for source in source_tags:
                Knowledge.objects.filter(space_tag_id=source.id).update(space_tag=target)
                Question.objects.filter(space_tag_id=source.id).update(space_tag=target)
        else:
            for source in source_tags:
                for knowledge in source.knowledge_items.all():
                    knowledge.tags.add(target)
                for question in source.question_items.all():
                    question.tags.add(target)
                source.knowledge_items.clear()
                source.question_items.clear()

        for source in source_tags:
            source.delete()

        target.name = merged_name
        if target.tag_type == 'TAG':
            target.sort_order = 0
            target.category_id = resolved_category_id
        try:
            target.save()
        except ValidationError as error:
            self._raise_validation_error(error)
        return Tag.objects.select_related('category').get(pk=target.pk)

    @transaction.atomic
    @log_content_action(
        'tag',
        'delete',
        _tag_type_log_description,
        group='标签管理',
        label='删除标签',
    )
    def delete(self, pk: int) -> Tag:
        tag = Tag.objects.filter(pk=pk).first()
        self.validate_not_none(tag, f'标签 {pk} 不存在')

        if tag.tag_type == 'SPACE':
            Knowledge.objects.filter(space_tag_id=tag.id).update(space_tag=None)
            Question.objects.filter(space_tag_id=tag.id).update(space_tag=None)
        else:
            tag.knowledge_items.clear()
            tag.question_items.clear()

        tag.delete()
        return tag

    def _resolve_existing_on_create(
        self,
        *,
        existing: Tag,
        tag_type: str,
        category_id: Optional[int],
        allow_reuse: bool,
    ) -> Tag:
        if tag_type == 'SPACE':
            raise BusinessError(
                code=ErrorCodes.VALIDATION_ERROR,
                message='同名 space 已存在',
            )
        if not allow_reuse:
            raise BusinessError(
                code=ErrorCodes.VALIDATION_ERROR,
                message='同名标签已存在',
            )
        if category_id is not None and existing.category_id is None:
            from apps.authorization.engine import get_engine

            get_engine(self.request).enforce('tags.change_tag', error_message='无权修改标签分类')
            existing.category_id = category_id
            existing.save(update_fields=['category'])
            existing = Tag.objects.select_related('category').get(pk=existing.pk)
        return existing

    @staticmethod
    def _resolve_category_id_or_error(category_id: Optional[int]) -> Optional[int]:
        if category_id is None:
            return None
        if not TagCategory.objects.filter(pk=category_id).exists():
            raise BusinessError(
                code=ErrorCodes.VALIDATION_ERROR,
                message='标签分类不存在',
            )
        return category_id

    def _apply_space_fields(self, tag: Tag, data: dict) -> None:
        if 'name' in data:
            tag.name = data['name']
        if 'color' in data:
            tag.color = data['color']
        if 'sort_order' in data:
            tag.sort_order = data['sort_order']
        tag.category = None

    def _apply_tag_fields(self, tag: Tag, data: dict) -> None:
        if 'name' in data:
            tag.name = data['name']
        if 'color' in data and data['color']:
            tag.color = data['color']
        if 'category_id' in data:
            tag.category_id = self._resolve_category_id_or_error(data['category_id'])
        tag.sort_order = 0

    def _migrate_tag_relations_to_space(self, tag: Tag) -> None:
        conflicting_knowledge_count = tag.knowledge_items.exclude(space_tag_id__isnull=True).count()
        conflicting_question_count = tag.question_items.exclude(space_tag_id__isnull=True).count()
        if conflicting_knowledge_count or conflicting_question_count:
            raise BusinessError(
                code=ErrorCodes.INVALID_OPERATION,
                message='该普通标签下已有知识或题目绑定了其他 space，无法直接改为 space',
                details={
                    'conflicting_knowledge_count': conflicting_knowledge_count,
                    'conflicting_question_count': conflicting_question_count,
                },
            )

        knowledge_ids = list(tag.knowledge_items.values_list('id', flat=True))
        question_ids = list(tag.question_items.values_list('id', flat=True))
        if knowledge_ids:
            Knowledge.objects.filter(id__in=knowledge_ids).update(space_tag=tag)
        if question_ids:
            Question.objects.filter(id__in=question_ids).update(space_tag=tag)
        tag.knowledge_items.clear()
        tag.question_items.clear()

    def _migrate_space_relations_to_tag(self, tag: Tag) -> None:
        knowledge_items = list(Knowledge.objects.filter(space_tag_id=tag.id))
        question_items = list(Question.objects.filter(space_tag_id=tag.id))

        for knowledge in knowledge_items:
            knowledge.tags.add(tag)
        for question in question_items:
            question.tags.add(tag)

        if knowledge_items:
            Knowledge.objects.filter(id__in=[item.id for item in knowledge_items]).update(space_tag=None)
        if question_items:
            Question.objects.filter(id__in=[item.id for item in question_items]).update(space_tag=None)

    @staticmethod
    def _raise_validation_error(error: ValidationError) -> None:
        message = error.messages[0] if getattr(error, 'messages', None) else str(error)
        raise BusinessError(
            code=ErrorCodes.VALIDATION_ERROR,
            message=message,
        )

    @staticmethod
    def _next_space_sort_order(*, exclude_id: Optional[int] = None) -> int:
        queryset = Tag.objects.filter(tag_type='SPACE')
        if exclude_id is not None:
            queryset = queryset.exclude(id=exclude_id)
        max_sort_order = queryset.aggregate(max_sort_order=Max('sort_order'))['max_sort_order'] or 0
        return max_sort_order + 1


_TAG_VIEW_IMPLYING_PERMS = (
    'tags.view_tag',
    'knowledge.add_knowledge',
    'knowledge.change_knowledge',
    'questions.view_question',
    'quizzes.view_quiz',
    'quizzes.add_quiz',
    'quizzes.change_quiz',
)


def enforce_tag_view_permission(
    request,
    error_message='无权查看标签',
    *,
    tag_type: Optional[str] = None,
    used_by: Optional[str] = None,
) -> None:
    from apps.authorization.engine import get_engine

    engine = get_engine(request)
    if any(engine.has_permission(code) for code in _TAG_VIEW_IMPLYING_PERMS):
        return
    if getattr(request.user, 'is_authenticated', False):
        if tag_type == 'SPACE' or used_by == 'knowledge':
            return
    raise BusinessError(code=ErrorCodes.PERMISSION_DENIED, message=error_message)
