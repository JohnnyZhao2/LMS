"""Knowledge services."""

from collections import defaultdict
import hashlib
import json
from typing import Optional

from apps.activity_logs.decorators import log_content_action
from django.db import transaction
from django.utils import timezone

from apps.authorization.engine import get_engine
from apps.tags.models import Tag
from apps.tags.resource_sync import (
    apply_resource_tag_changes,
    pop_resource_tag_payload,
)
from apps.tags.services import TagService
from apps.tags.validators import get_scoped_tag_ids_or_error, get_space_tag_or_error
from core.base_service import BaseService

from .models import Knowledge, KnowledgeRevision
from .selectors import get_knowledge_by_id


SPACE_IMPORT_COLORS = (
    '#FFE45C',
    '#7A38D6',
    '#F0444F',
    '#63EEB1',
    '#BDC0CF',
    '#FF86A3',
    '#0A0A0A',
    '#28A3D1',
    '#23BE73',
    '#F6D4C8',
    '#2A6CE5',
    '#C8FF00',
    '#FF9966',
    '#B8A9DB',
    '#9DD3DC',
    '#C89AAA',
)


def _row_fail(row_number: int, reason: str) -> dict:
    return {'row_number': row_number, 'reason': reason}


def build_knowledge_revision_payload(knowledge: Knowledge) -> dict:
    return {
        'title': knowledge.title,
        'summary': knowledge.summary,
        'content': knowledge.content,
        'risk_level': knowledge.risk_level,
        'required_auth': knowledge.required_auth,
        'owner': knowledge.owner,
        'external_doc_url': knowledge.external_doc_url,
        'related_links': knowledge.related_links,
        'space_tag_name': knowledge.space_tag.name if knowledge.space_tag else '',
        'tags_json': [
            {'id': tag.id, 'name': tag.name, 'tag_type': tag.tag_type, 'category': tag.category}
            for tag in knowledge.tags.order_by('id')
        ],
    }


def build_knowledge_revision_hash(payload: dict) -> str:
    normalized = json.dumps(payload, sort_keys=True, ensure_ascii=False, default=str)
    return hashlib.sha256(normalized.encode('utf-8')).hexdigest()


def ensure_knowledge_revision(knowledge: Knowledge, *, actor) -> KnowledgeRevision:
    payload = build_knowledge_revision_payload(knowledge)
    content_hash = build_knowledge_revision_hash(payload)
    latest = KnowledgeRevision.objects.filter(source_knowledge=knowledge).order_by('-revision_number').first()
    if latest and latest.content_hash == content_hash:
        return latest

    next_revision_number = (latest.revision_number if latest else 0) + 1
    return KnowledgeRevision.objects.create(
        source_knowledge=knowledge,
        revision_number=next_revision_number,
        title=payload['title'],
        summary=payload['summary'],
        content=payload['content'],
        risk_level=payload['risk_level'],
        required_auth=payload['required_auth'],
        owner=payload['owner'],
        external_doc_url=payload['external_doc_url'],
        related_links=payload['related_links'],
        space_tag_name=payload['space_tag_name'],
        tags_json=payload['tags_json'],
        content_hash=content_hash,
        created_by=actor,
    )


class KnowledgeService(BaseService):
    """知识文档应用服务。"""

    def get_by_id(self, pk: int) -> Knowledge:
        knowledge = get_knowledge_by_id(pk)
        self.validate_not_none(knowledge, f'知识文档 {pk} 不存在')
        return knowledge

    @transaction.atomic
    @log_content_action('knowledge', 'create', '', group='知识文档', label='创建知识文档')
    def create(self, data: dict) -> Knowledge:
        return self._create_record(data)

    @transaction.atomic
    @log_content_action('knowledge', 'update', '', group='知识文档', label='更新知识文档')
    def update(self, pk: int, data: dict) -> Knowledge:
        knowledge, _changed = self._update_record(pk, data)
        return knowledge

    @transaction.atomic
    @log_content_action('knowledge', 'delete', '', group='知识文档', label='删除知识文档')
    def delete(self, pk: int) -> Knowledge:
        return self._delete_record(pk)

    def increment_view_count(self, pk: int) -> int:
        return self.get_by_id(pk).increment_view_count()

    def _create_record(self, data: dict) -> Knowledge:
        payload = dict(data)
        payload['created_by'] = self.user
        payload['updated_by'] = self.user
        tag_payload = pop_resource_tag_payload(payload, scope='knowledge')
        knowledge = Knowledge.objects.create(**payload)
        apply_resource_tag_changes(
            knowledge,
            space_tag_id=tag_payload.space_tag_id,
            tag_ids=tag_payload.tag_ids,
            space_tag_provided=tag_payload.space_tag_provided,
            tag_ids_provided=True,
        )
        return knowledge

    def _update_record(self, pk: int, data: dict) -> tuple:
        """返回 (knowledge, changed)。"""
        knowledge = self.get_by_id(pk)
        data = dict(data)
        if 'is_pinned' in data:
            want_pinned = bool(data.pop('is_pinned'))
            if want_pinned != bool(knowledge.pinned_at):
                data['pinned_at'] = timezone.now() if want_pinned else None

        current_tag_ids = list(knowledge.tags.values_list('id', flat=True))
        payload = pop_resource_tag_payload(
            data,
            scope='knowledge',
            default_space_tag_id=knowledge.space_tag_id,
            default_tag_ids=current_tag_ids,
        )
        changed_fields = {
            key: value
            for key, value in data.items()
            if getattr(knowledge, key, None) != value
        }
        space_changed = (
            payload.space_tag_provided
            and payload.space_tag_id != knowledge.space_tag_id
        )
        tags_changed = (
            payload.tag_ids_provided
            and set(payload.tag_ids) != set(current_tag_ids)
        )
        if not changed_fields and not space_changed and not tags_changed:
            return knowledge, False

        pin_only = set(changed_fields.keys()) == {'pinned_at'} and not space_changed and not tags_changed
        if not pin_only:
            changed_fields['updated_by'] = self.user
        for key, value in changed_fields.items():
            setattr(knowledge, key, value)
        update_fields = list(changed_fields.keys())
        if not pin_only:
            # update_fields 必须显式带上 updated_at，否则 auto_now 不生效
            update_fields.append('updated_at')
        knowledge.save(update_fields=update_fields)
        apply_resource_tag_changes(
            knowledge,
            space_tag_id=payload.space_tag_id,
            tag_ids=payload.tag_ids,
            space_tag_provided=space_changed,
            tag_ids_provided=tags_changed,
        )
        return knowledge, True

    def _delete_record(self, pk: int) -> Knowledge:
        knowledge = self.get_by_id(pk)
        revisions = list(knowledge.revisions.all())
        knowledge.delete()
        KnowledgeRevision.objects.filter(
            id__in=[revision.id for revision in revisions],
            knowledge_tasks__isnull=True,
        ).delete()
        return knowledge

    def _execute_bulk_import(
        self,
        items: list[dict],
        mapped_fields: Optional[list[str]] = None,
    ) -> dict:
        """按 业务编号(external_key) > 知识ID > (space, section, title) 批量 upsert。

        传入 mapped_fields 时，更新已有记录仅覆盖本次映射的字段，不清空未映射字段。
        """
        created = updated = unchanged = 0
        failures: list[dict] = []
        mapped_set = set(mapped_fields) if mapped_fields is not None else None

        def is_mapped(field: str) -> bool:
            return mapped_set is None or field in mapped_set

        space_by_name = {t.name.strip(): t for t in Tag.objects.filter(tag_type='SPACE')}
        tag_by_name = {t.name.strip(): t for t in Tag.objects.filter(tag_type='TAG')}
        by_external_key: dict[str, int] = {}
        by_natural_key: dict[tuple[Optional[int], str], list[int]] = defaultdict(list)
        by_natural_key_no_ext: dict[tuple[Optional[int], str], list[int]] = defaultdict(list)
        for kid, ext_key, space_id, ttl in Knowledge.objects.values_list(
            'id', 'external_key', 'space_tag_id', 'title',
        ):
            if ext_key:
                by_external_key[ext_key] = kid
            if ttl:
                by_natural_key[(space_id, ttl)].append(kid)
                if not ext_key:
                    by_natural_key_no_ext[(space_id, ttl)].append(kid)

        space_color_idx = len(space_by_name)
        tag_service = TagService(self.request)
        checked_perms: set[str] = set()
        seen_ext_keys: dict[str, int] = {}
        seen_keys: dict[tuple[str, str], int] = {}

        def enforce_once(perm: str, error_message: str) -> None:
            if perm not in checked_perms:
                get_engine(self.request).enforce(perm, error_message=error_message)
                checked_perms.add(perm)

        for item in items:
            row_number = item['row_number']
            payload = {k: v for k, v in item.items() if k != 'row_number'}
            external_key = str(payload.get('external_key') or '').strip() or None
            payload['external_key'] = external_key
            space_name = payload.pop('space_name', '')
            raw_tag_items = payload.pop('tag_items', [])

            title = str(payload.get('title') or '').strip()
            summary = str(payload.get('summary') or '').strip()
            url = str(payload.get('external_doc_url') or '').strip()
            content = str(payload.get('content') or '').strip()
            if not title and not summary and not url and not content:
                failures.append(_row_fail(row_number, '标题、针对故障、文档链接、步骤摘要都为空'))
                continue

            # 1. 表内唯一性校验 + 定位更新目标（优先级：业务编号 > (空间, 标题)）
            target_id: Optional[int] = None
            if external_key:
                if external_key in seen_ext_keys:
                    failures.append(_row_fail(row_number, f'业务编号「{external_key}」与第 {seen_ext_keys[external_key]} 行重复'))
                    continue
                seen_ext_keys[external_key] = row_number
                target_id = by_external_key.get(external_key)
            elif title:
                dedup_key = (space_name, title)
                if dedup_key in seen_keys:
                    failures.append(_row_fail(row_number, f'「{title}」与第 {seen_keys[dedup_key]} 行重复'))
                    continue
                seen_keys[dedup_key] = row_number

            # 2. 解析空间（仅当新建或本次映射了空间列时）
            if is_mapped('space') or target_id is None:
                if not space_name:
                    payload['space_tag_id'] = None
                else:
                    space_tag = space_by_name.get(space_name)
                    if not space_tag:
                        enforce_once('tags.add_tag', '无权创建标签')
                        space_tag = tag_service.create({
                            'name': space_name,
                            'tag_type': 'SPACE',
                            'color': SPACE_IMPORT_COLORS[space_color_idx % len(SPACE_IMPORT_COLORS)],
                        })
                        space_color_idx += 1
                        space_by_name[space_name] = space_tag
                    payload['space_tag_id'] = space_tag.id

            # 自然键匹配：未命中业务编号时，允许回填到库中尚未设置业务编号的同名同空间记录
            if target_id is None and title:
                pool = by_natural_key_no_ext if external_key else by_natural_key
                matched_ids = pool.get((payload.get('space_tag_id'), title), [])
                if len(matched_ids) > 1:
                    failures.append(_row_fail(row_number, f'「{title}」在库中对应 {len(matched_ids)} 条同名知识，请先补齐「业务编号」精确匹配'))
                    continue
                if len(matched_ids) == 1:
                    target_id = matched_ids[0]

            # 3. 解析标签（仅当新建或本次映射了标签列时）
            if is_mapped('tags') or target_id is None:
                resolved_tag_specs: list[tuple[str, str]] = []
                seen_tag_names: set[str] = set()
                for spec in raw_tag_items:
                    t_name = str(spec.get('name') or '').strip()
                    t_cat = str(spec.get('category') or '').strip()
                    if t_name and t_name not in seen_tag_names:
                        seen_tag_names.add(t_name)
                        resolved_tag_specs.append((t_name, t_cat))

                tag_ids: list[int] = []
                for name, category in resolved_tag_specs:
                    tag = tag_by_name.get(name)
                    if not tag or not tag.allow_knowledge:
                        enforce_once('tags.add_tag', '无权创建标签')
                        tag = tag_service.create({
                            'name': name,
                            'tag_type': 'TAG',
                            'category': category,
                            'current_module': 'knowledge',
                            'allow_knowledge': True,
                            'extend_scope': True,
                        })
                        tag_by_name[name] = tag
                    elif category and not tag.category:
                        enforce_once('tags.change_tag', '无权修改标签分类')
                        tag.category = category
                        tag.save(update_fields=['category'])
                    tag_ids.append(tag.id)
                payload['tag_ids'] = tag_ids

            if target_id is not None:
                enforce_once('knowledge.change_knowledge', '无权更新已有知识文档')
                if mapped_set is not None:
                    field_map = (
                        ('title', 'title'), ('summary', 'summary'), ('content', 'content'),
                        ('url', 'external_doc_url'), ('related_links', 'related_links'),
                        ('risk_level', 'risk_level'), ('required_auth', 'required_auth'),
                        ('owner', 'owner'), ('space', 'space_tag_id'), ('tags', 'tag_ids'),
                    )
                    update_payload = {
                        dst: payload[dst]
                        for src, dst in field_map
                        if src in mapped_set and dst in payload
                    }
                    if external_key:
                        update_payload['external_key'] = external_key
                else:
                    update_payload = dict(payload)

                _knowledge, changed = self._update_record(target_id, update_payload)
                if external_key:
                    by_external_key[external_key] = target_id
                    if title:
                        bucket = by_natural_key_no_ext.get((payload.get('space_tag_id'), title))
                        if bucket and target_id in bucket:
                            bucket.remove(target_id)
                if changed:
                    updated += 1
                else:
                    unchanged += 1
                continue

            knowledge = self._create_record(dict(payload))
            if external_key:
                by_external_key[external_key] = knowledge.id
            if title:
                by_natural_key[(payload.get('space_tag_id'), title)].append(knowledge.id)
                if not external_key:
                    by_natural_key_no_ext[(payload.get('space_tag_id'), title)].append(knowledge.id)
            created += 1

        return {
            'created': created,
            'updated': updated,
            'unchanged': unchanged,
            'failures': failures,
        }

    @transaction.atomic
    def preview_bulk_import(
        self,
        items: list[dict],
        mapped_fields: Optional[list[str]] = None,
    ) -> dict:
        """在回滚事务内预演批量导入，精确返回预计新建/更新/未变更与失败行。"""
        sid = transaction.savepoint()
        try:
            return self._execute_bulk_import(items=items, mapped_fields=mapped_fields)
        finally:
            transaction.savepoint_rollback(sid)

    @transaction.atomic
    @log_content_action('knowledge', 'import', '', group='知识文档', label='批量导入知识文档')
    def bulk_import(
        self,
        items: list[dict],
        mapped_fields: Optional[list[str]] = None,
    ) -> dict:
        return self._execute_bulk_import(items=items, mapped_fields=mapped_fields)

    @transaction.atomic
    @log_content_action('knowledge', 'bulk_update', '', group='知识文档', label='批量更新知识文档')
    def bulk_update(
        self,
        *,
        ids: list[int],
        update_space: bool = False,
        space_tag_id: Optional[int] = None,
        add_tag_ids: Optional[list[int]] = None,
    ) -> dict:
        """批量更新选中知识的空间与标签。"""
        unique_ids = list(dict.fromkeys(ids))
        if update_space and space_tag_id is not None:
            get_space_tag_or_error(space_tag_id)
        validated_add_tag_ids = get_scoped_tag_ids_or_error(
            add_tag_ids or [],
            scope='knowledge',
        )
        valid_add_tags = (
            list(Tag.objects.filter(id__in=validated_add_tag_ids))
            if validated_add_tag_ids
            else []
        )
        knowledge_list = list(
            Knowledge.objects.filter(id__in=unique_ids).prefetch_related('tags')
        )
        updated_count = 0
        for knowledge in knowledge_list:
            update_fields: list[str] = []
            if update_space and knowledge.space_tag_id != space_tag_id:
                knowledge.space_tag_id = space_tag_id
                update_fields.append('space_tag')
            tags_added = False
            if valid_add_tags:
                existing_ids = {t.id for t in knowledge.tags.all()}
                new_tags = [tag for tag in valid_add_tags if tag.id not in existing_ids]
                if new_tags:
                    knowledge.tags.add(*new_tags)
                    tags_added = True
            if update_fields or tags_added:
                knowledge.updated_by = self.user
                update_fields.extend(['updated_by', 'updated_at'])
                knowledge.save(update_fields=update_fields)
                updated_count += 1
        return {'updated': updated_count}

    @transaction.atomic
    @log_content_action('knowledge', 'bulk_delete', '', group='知识文档', label='批量删除知识文档')
    def bulk_delete(self, *, ids: list[int]) -> dict:
        """按知识 ID 列表批量删除。"""
        unique_ids = list(dict.fromkeys(ids))
        existing_ids = list(
            Knowledge.objects.filter(id__in=unique_ids).values_list('id', flat=True)
        )
        if not existing_ids:
            return {'deleted': 0, 'failures': []}
        revision_ids = list(
            KnowledgeRevision.objects.filter(
                source_knowledge_id__in=existing_ids,
            ).values_list('id', flat=True)
        )
        Knowledge.objects.filter(id__in=existing_ids).delete()
        if revision_ids:
            KnowledgeRevision.objects.filter(
                id__in=revision_ids,
                knowledge_tasks__isnull=True,
            ).delete()
        return {'deleted': len(existing_ids), 'failures': []}
