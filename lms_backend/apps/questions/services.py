"""题目应用服务。"""

import json
import random
from typing import Optional

from django.db import transaction
from django.db.models import Count, ProtectedError

from apps.activity_logs.decorators import log_content_action
from apps.activity_logs.text import preview_text
from apps.authorization.engine import get_engine
from apps.tags.resource_sync import (
    BulkImportTagResolver,
    apply_resource_tag_changes,
    bulk_update_resource_tags,
    make_enforce_once,
    pop_resource_tag_payload,
)
from apps.tags.services import TagService
from core.base_service import BaseService
from core.exceptions import BusinessError, ErrorCodes

from .models import Question, QuestionOption
from .selectors import (
    apply_question_filters,
    question_base_queryset,
)


_QUESTION_UPDATE_FIELD_LABELS = {
    'content': '题干',
    'question_type': '题型',
    'options': '选项',
    'answer': '答案',
    'explanation': '解析',
    'space_tag_id': '所属空间',
}


def _question_log_description(ctx: dict) -> str:
    question = ctx['result']
    return question.get_question_type_display()


def _question_update_log_description(ctx: dict) -> str:
    question = ctx['result']
    preview = preview_text(question.content)
    identity = f'题目#{question.id}（{preview}）' if preview else f'题目#{question.id}'
    payload = ctx.get('data')
    if not isinstance(payload, dict):
        return f'{identity}，更新了题目信息'

    changed_fields = [
        label for key, label in _QUESTION_UPDATE_FIELD_LABELS.items() if key in payload
    ]
    if 'tag_ids' in payload:
        changed_fields.append(f'标签（{len(payload.get("tag_ids") or [])} 个）')
    summary = f'更新了{"、".join(changed_fields)}' if changed_fields else '更新了题目信息'
    return f'{identity}，{summary}'


class QuestionService(BaseService):
    """题目应用服务。"""

    def get_by_id(self, pk: int) -> Question:
        question = self.get_queryset().filter(pk=pk).first()
        self.validate_not_none(question, f'题目 {pk} 不存在')
        return question

    def get_queryset(
        self,
        filters: dict = None,
        search: str = None,
        ordering: str = '-created_at',
    ):
        queryset = get_engine(self.request).scope_filter('questions.view_question', base_queryset=question_base_queryset())
        queryset = apply_question_filters(queryset, filters or {}, search)
        if ordering:
            queryset = queryset.order_by(ordering)
        return queryset

    @transaction.atomic
    @log_content_action(
        'question',
        'create',
        _question_log_description,
        group='题目',
        label='创建题目',
    )
    def create(self, data: dict) -> Question:
        get_engine(self.request).enforce('questions.add_question', error_message='无权创建题目')
        return self._create_record(data)

    def _create_record(self, data: dict, *, validate: bool = True) -> Question:
        payload = dict(data)
        if validate:
            self.validate_question_payload(payload)
        tag_payload = pop_resource_tag_payload(payload)
        question_data, option_defs = self._build_storage_payload(
            self._build_merged_question_payload(payload)
        )
        question = Question.objects.create(
            **question_data,
            created_by=self.user,
            updated_by=self.user,
        )
        self._sync_question_options(question, option_defs)
        apply_resource_tag_changes(
            question,
            space_tag_id=tag_payload.space_tag_id,
            tag_ids=tag_payload.tag_ids,
            space_tag_provided=True,
            tag_ids_provided=True,
        )
        return question

    def _execute_bulk_import(
        self,
        items: list[dict],
        *,
        include_questions: bool = False,
    ) -> dict:
        created_ids: list[int] = []
        failures: list[dict] = []
        tag_service = TagService(self.request)
        tag_resolver = BulkImportTagResolver(
            tag_service=tag_service,
            enforce_once=make_enforce_once(self.request),
        )

        for item in items:
            row_number = item['row_number']
            payload = {k: v for k, v in item.items() if k != 'row_number'}
            content = str(payload.get('content') or '').strip()
            if not content:
                failures.append({'row_number': row_number, 'reason': '题干不能为空'})
                continue
            payload['content'] = content
            space_name = payload.pop('space_name', '')
            raw_tag_items = payload.pop('tag_items', [])

            try:
                self.validate_question_payload(payload)
                payload['space_tag_id'] = tag_resolver.resolve_space_id(space_name)
                payload['tag_ids'] = tag_resolver.resolve_tag_ids(raw_tag_items)
                question = self._create_record(payload, validate=False)
                created_ids.append(question.id)
            except BusinessError as error:
                failures.append({'row_number': row_number, 'reason': error.message})

        result = {
            'created': len(created_ids),
            'updated': 0,
            'unchanged': 0,
            'failures': failures,
        }
        if include_questions:
            if created_ids:
                by_id = {q.id: q for q in question_base_queryset().filter(id__in=created_ids)}
                result['questions'] = [by_id[qid] for qid in created_ids if qid in by_id]
            else:
                result['questions'] = []
        return result

    @transaction.atomic
    def preview_bulk_import(self, items: list[dict]) -> dict:
        """在回滚事务内预演批量导入。"""
        sid = transaction.savepoint()
        try:
            return self._execute_bulk_import(items=items)
        finally:
            transaction.savepoint_rollback(sid)

    @transaction.atomic
    @log_content_action('question', 'import', '', group='题目', label='批量导入题目')
    def bulk_import(self, items: list[dict]) -> dict:
        return self._execute_bulk_import(items=items, include_questions=True)

    @transaction.atomic
    @log_content_action('question', 'bulk_update', '', group='题目', label='批量更新题目')
    def bulk_update(
        self,
        *,
        ids: list[int],
        update_space: bool = False,
        space_tag_id: Optional[int] = None,
        add_tag_ids: Optional[list[int]] = None,
    ) -> dict:
        unique_ids = list(dict.fromkeys(ids))
        questions = list(
            self.get_queryset(ordering=None).filter(id__in=unique_ids).prefetch_related('tags')
        )
        updated_count = bulk_update_resource_tags(
            questions,
            user=self.user,
            update_space=update_space,
            space_tag_id=space_tag_id,
            add_tag_ids=add_tag_ids,
            before_update=lambda question: get_engine(self.request).enforce(
                'questions.change_question',
                resource=question,
                error_message='无权编辑部分选中题目',
            ),
        )
        return {'updated': updated_count}

    @transaction.atomic
    @log_content_action('question', 'bulk_delete', '', group='题目', label='批量删除题目')
    def bulk_delete(self, *, ids: list[int]) -> dict:
        unique_ids = list(dict.fromkeys(ids))
        questions = list(self.get_queryset(ordering=None).filter(id__in=unique_ids))
        deleted = 0
        skipped: list[dict] = []
        for question in questions:
            get_engine(self.request).enforce(
                'questions.delete_question',
                resource=question,
                error_message='无权删除部分选中题目',
            )
            try:
                question.delete()
                deleted += 1
            except ProtectedError:
                skipped.append({'id': question.id, 'reason': '已被试卷引用'})
        return {'deleted': deleted, 'skipped': skipped}

    def random_pick(
        self,
        *,
        space_tag_id: Optional[int] = None,
        tag_ids: Optional[list[int]] = None,
        exclude_ids: Optional[list[int]] = None,
        counts: Optional[dict[str, int]] = None,
        dry_run: bool = False,
    ) -> dict:
        filters = {
            key: value
            for key, value in (
                ('space_tag_id', space_tag_id),
                ('tag_ids', tag_ids),
                ('exclude_ids', exclude_ids),
            )
            if value is not None and value != []
        }

        base_qs = apply_question_filters(
            get_engine(self.request).scope_filter('questions.view_question', base_queryset=Question.objects.all()),
            filters,
        )
        matched_ids = base_qs.values('id')
        available = {choice[0]: 0 for choice in Question.QUESTION_TYPE_CHOICES}

        if dry_run:
            available_rows = (
                Question.objects.filter(id__in=matched_ids)
                .values('question_type')
                .annotate(total=Count('id'))
            )
            for row in available_rows:
                available[row['question_type']] = row['total']
            return {'available': available, 'questions': []}

        by_type: dict[str, list[int]] = {choice[0]: [] for choice in Question.QUESTION_TYPE_CHOICES}
        for qid, qtype in Question.objects.filter(id__in=matched_ids).values_list('id', 'question_type'):
            if qtype in by_type:
                by_type[qtype].append(qid)
                available[qtype] += 1

        picked_ids: list[int] = []
        for qtype, _label in Question.QUESTION_TYPE_CHOICES:
            want = int((counts or {}).get(qtype) or 0)
            candidate_ids = by_type[qtype]
            if want > 0 and candidate_ids:
                picked_ids.extend(random.sample(candidate_ids, min(want, len(candidate_ids))))

        if not picked_ids:
            return {'available': available, 'questions': []}

        by_id = {q.id: q for q in question_base_queryset().filter(id__in=picked_ids)}
        picked_questions = [by_id[qid] for qid in picked_ids if qid in by_id]
        return {'available': available, 'questions': picked_questions}

    @transaction.atomic
    @log_content_action(
        'question',
        'update',
        _question_update_log_description,
        group='题目',
        label='更新题目',
    )
    def update(self, pk: int, data: dict) -> Question:
        Question.objects.select_for_update().filter(pk=pk).first()
        question = self.get_by_id(pk)
        get_engine(self.request).enforce('questions.change_question', resource=question, error_message='无权编辑此题目')

        payload = dict(data)
        self.validate_question_payload(payload, source=question)
        current_tag_ids = self._list_question_tag_ids(question)
        tag_payload = pop_resource_tag_payload(
            payload,
            default_space_tag_id=question.space_tag_id,
            default_tag_ids=current_tag_ids,
        )
        merged_payload = self._build_merged_question_payload(payload, source=question)
        has_content_changes = self._has_question_content_changes(question, merged_payload)
        space_changed = (
            tag_payload.space_tag_provided
            and tag_payload.space_tag_id != question.space_tag_id
        )
        tags_changed = (
            tag_payload.tag_ids_provided
            and set(tag_payload.tag_ids) != set(current_tag_ids)
        )
        if not has_content_changes and not space_changed and not tags_changed:
            return question

        model_payload, option_defs = self._build_storage_payload(merged_payload)
        changed_fields = {
            field: value
            for field, value in model_payload.items()
            if getattr(question, field) != value
        }
        changed_fields['updated_by'] = self.user
        for key, value in changed_fields.items():
            setattr(question, key, value)
        question.save(update_fields=[*changed_fields.keys(), 'updated_at'])
        if has_content_changes:
            self._sync_question_options(question, option_defs)

        apply_resource_tag_changes(
            question,
            space_tag_id=tag_payload.space_tag_id,
            tag_ids=tag_payload.tag_ids,
            space_tag_provided=space_changed,
            tag_ids_provided=tags_changed,
        )
        return question

    @transaction.atomic
    @log_content_action(
        'question',
        'delete',
        _question_log_description,
        group='题目',
        label='删除题目',
    )
    def delete(self, pk: int) -> Question:
        Question.objects.select_for_update(of=('self',)).filter(pk=pk).only('id').first()
        question = self.get_by_id(pk)
        get_engine(self.request).enforce('questions.delete_question', resource=question, error_message='无权删除此题目')
        if question.quiz_uses.exists():
            raise BusinessError(
                code=ErrorCodes.INVALID_OPERATION,
                message='题目仍被当前试卷引用，请先从试卷移除',
            )
        try:
            question.delete()
        except ProtectedError:
            raise BusinessError(
                code=ErrorCodes.INVALID_OPERATION,
                message='该题目已被试卷引用，无法删除',
            )
        return question

    @classmethod
    def validate_question_payload(
        cls,
        data: dict,
        *,
        source: Optional[Question] = None,
    ) -> None:
        merged_data = {
            'question_type': data.get('question_type', source.question_type if source else None),
            'options': data.get('options', source.options if source else []),
            'answer': data.get('answer', source.answer if source else None),
        }
        cls._validate_question_content(merged_data)

    @classmethod
    def _validate_question_content(cls, data: dict) -> None:
        question_type = data.get('question_type')
        options = data.get('options', [])
        answer = data.get('answer')

        if question_type in ['SINGLE_CHOICE', 'MULTIPLE_CHOICE']:
            if not isinstance(options, list) or not options:
                raise BusinessError(
                    code=ErrorCodes.VALIDATION_ERROR,
                    message='选择题必须设置选项',
                )

            option_keys = []
            for opt in options:
                if not isinstance(opt, dict) or 'key' not in opt or 'value' not in opt:
                    raise BusinessError(
                        code=ErrorCodes.VALIDATION_ERROR,
                        message='选项格式错误，必须包含 key 和 value',
                    )
                if not str(opt['value']).strip():
                    raise BusinessError(
                        code=ErrorCodes.VALIDATION_ERROR,
                        message='选项内容不能为空',
                    )
                option_keys.append(opt['key'])

            if len(option_keys) != len(set(option_keys)):
                raise BusinessError(
                    code=ErrorCodes.VALIDATION_ERROR,
                    message='选项 key 不能重复',
                )

            if question_type == 'SINGLE_CHOICE':
                if not isinstance(answer, str):
                    raise BusinessError(
                        code=ErrorCodes.VALIDATION_ERROR,
                        message='单选题答案必须是字符串',
                    )
                if answer not in option_keys:
                    raise BusinessError(
                        code=ErrorCodes.VALIDATION_ERROR,
                        message='单选题答案必须是有效的选项',
                    )
            else:
                if not isinstance(answer, list) or not answer:
                    raise BusinessError(
                        code=ErrorCodes.VALIDATION_ERROR,
                        message='多选题至少需要选择一个正确答案',
                    )
                for ans in answer:
                    if ans not in option_keys:
                        raise BusinessError(
                            code=ErrorCodes.VALIDATION_ERROR,
                            message=f'多选题答案 {ans} 不是有效的选项',
                        )
        elif question_type == 'TRUE_FALSE':
            if answer not in ['TRUE', 'FALSE']:
                raise BusinessError(
                    code=ErrorCodes.VALIDATION_ERROR,
                    message='判断题答案必须是 TRUE 或 FALSE',
                )
        elif question_type == 'SHORT_ANSWER':
            if not isinstance(answer, str):
                raise BusinessError(
                    code=ErrorCodes.VALIDATION_ERROR,
                    message='简答题答案必须是字符串',
                )
        else:
            raise BusinessError(
                code=ErrorCodes.VALIDATION_ERROR,
                message='不支持的题目类型',
            )

    def _build_merged_question_payload(
        self,
        data: dict,
        *,
        source: Optional[Question] = None,
    ) -> dict:
        return {
            'content': data.get('content', source.content if source else ''),
            'question_type': data.get('question_type', source.question_type if source else None),
            'options': data.get('options', source.options if source else []),
            'answer': data.get('answer', source.answer if source else None),
            'explanation': data.get('explanation', source.explanation if source else ''),
        }

    def _build_storage_payload(self, merged_payload: dict) -> tuple[dict, list[dict]]:
        question_type = merged_payload['question_type']
        answer = merged_payload.get('answer')
        return (
            {
                'content': merged_payload['content'],
                'question_type': question_type,
                'reference_answer': answer if question_type == 'SHORT_ANSWER' else '',
                'explanation': merged_payload.get('explanation', ''),
            },
            self._build_option_definitions(
                question_type=question_type,
                options=merged_payload.get('options', []),
                answer=answer,
            ),
        )

    def _build_option_definitions(
        self,
        *,
        question_type: str,
        options: list[dict],
        answer,
    ) -> list[dict]:
        if question_type == 'SHORT_ANSWER':
            return []
        if question_type == 'TRUE_FALSE':
            label_map = {
                opt['key']: opt['value']
                for opt in options
                if isinstance(opt, dict) and opt.get('key') in {'TRUE', 'FALSE'}
            }
            return [
                {
                    'sort_order': 1,
                    'content': label_map.get('TRUE') or '正确',
                    'is_correct': answer == 'TRUE',
                },
                {
                    'sort_order': 2,
                    'content': label_map.get('FALSE') or '错误',
                    'is_correct': answer == 'FALSE',
                },
            ]
        correct_keys = {answer} if question_type == 'SINGLE_CHOICE' else set(answer or [])
        return [
            {
                'sort_order': index + 1,
                'content': str(option['value']).strip(),
                'is_correct': option['key'] in correct_keys,
            }
            for index, option in enumerate(options)
        ]

    def _serialize_question_payload(self, question: Question) -> dict:
        return {
            'content': question.content,
            'question_type': question.question_type,
            'options': question.options,
            'answer': question.answer,
            'explanation': question.explanation,
        }

    def _has_question_content_changes(self, question: Question, merged_payload: dict) -> bool:
        current_payload = self._serialize_question_payload(question)
        return json.dumps(current_payload, sort_keys=True, default=str) != json.dumps(
            merged_payload,
            sort_keys=True,
            default=str,
        )

    def _sync_question_options(self, question: Question, option_defs: list[dict]) -> None:
        question.question_options.all().delete()
        prefetched_cache = getattr(question, '_prefetched_objects_cache', None)
        if prefetched_cache is not None:
            prefetched_cache.pop('question_options', None)
        if not option_defs:
            return
        QuestionOption.objects.bulk_create(
            [
                QuestionOption(
                    question=question,
                    sort_order=option_def['sort_order'],
                    content=option_def['content'],
                    is_correct=option_def['is_correct'],
                )
                for option_def in option_defs
            ]
        )

    def _list_question_tag_ids(self, question: Question) -> list[int]:
        return list(question.tags.values_list('id', flat=True))
