from __future__ import annotations

from dataclasses import dataclass
from typing import Callable, Optional

from .models import Tag, TagCategory
from .validators import assign_space_tag, get_space_tag_or_error, get_tag_ids_or_error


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


@dataclass(frozen=True)
class ResourceTagPayload:
    space_tag_id: Optional[int]
    tag_ids: list[int]
    space_tag_provided: bool
    tag_ids_provided: bool


def pop_resource_tag_payload(
    data: dict,
    *,
    default_space_tag_id: Optional[int] = None,
    default_tag_ids: Optional[list[int]] = None,
) -> ResourceTagPayload:
    space_tag_provided = 'space_tag_id' in data
    tag_ids_provided = 'tag_ids' in data
    space_tag_id = (
        data.pop('space_tag_id')
        if space_tag_provided
        else default_space_tag_id
    )
    raw_tag_ids = (
        data.pop('tag_ids')
        if tag_ids_provided
        else list(default_tag_ids or [])
    )
    tag_ids = get_tag_ids_or_error(raw_tag_ids or [])
    return ResourceTagPayload(
        space_tag_id=space_tag_id,
        tag_ids=tag_ids,
        space_tag_provided=space_tag_provided,
        tag_ids_provided=tag_ids_provided,
    )


def apply_resource_tag_changes(
    resource,
    *,
    space_tag_id: Optional[int],
    tag_ids: list[int],
    space_tag_provided: bool,
    tag_ids_provided: bool,
) -> None:
    if space_tag_provided:
        assign_space_tag(resource, space_tag_id, clear_when_none=True)
    if tag_ids_provided:
        resource.tags.set(tag_ids)


class BulkImportTagResolver:
    """批量导入时按名称解析并按需创建空间与标签（知识/题目共用）。"""

    def __init__(self, *, tag_service, enforce_once: Callable[[str, str], None]):
        self.tag_service = tag_service
        self.enforce_once = enforce_once
        self.space_by_name = {t.name.strip(): t for t in Tag.objects.filter(tag_type='SPACE')}
        self.tag_by_name = {t.name.strip(): t for t in Tag.objects.filter(tag_type='TAG')}
        self.category_by_name = {c.name.strip(): c for c in TagCategory.objects.all()}
        self._space_color_idx = len(self.space_by_name)
        self._cat_sort_order = max((c.sort_order for c in self.category_by_name.values()), default=0)

    def resolve_category_id(self, category_name: str) -> Optional[int]:
        name = (category_name or '').strip()
        if not name:
            return None
        category = self.category_by_name.get(name)
        if not category:
            self.enforce_once('tags.add_tag', '无权创建标签分类')
            self._cat_sort_order += 1
            category = TagCategory.objects.create(name=name, sort_order=self._cat_sort_order)
            self.category_by_name[name] = category
        return category.id

    def resolve_space_id(self, space_name: str) -> Optional[int]:
        name = (space_name or '').strip()
        if not name:
            return None
        space_tag = self.space_by_name.get(name)
        if not space_tag:
            self.enforce_once('tags.add_tag', '无权创建标签')
            space_tag = self.tag_service.create({
                'name': name,
                'tag_type': 'SPACE',
                'color': SPACE_IMPORT_COLORS[self._space_color_idx % len(SPACE_IMPORT_COLORS)],
            })
            self._space_color_idx += 1
            self.space_by_name[name] = space_tag
        return space_tag.id

    def resolve_tag_ids(self, raw_tag_items: list[dict]) -> list[int]:
        tag_ids: list[int] = []
        seen_names: set[str] = set()
        for spec in raw_tag_items or []:
            name = str(spec.get('name') or '').strip()
            if not name or name in seen_names:
                continue
            seen_names.add(name)
            category_name = str(spec.get('category') or '').strip()
            tag = self.tag_by_name.get(name)
            if not tag:
                self.enforce_once('tags.add_tag', '无权创建标签')
                tag = self.tag_service.create({
                    'name': name,
                    'tag_type': 'TAG',
                    'category_id': self.resolve_category_id(category_name),
                })
                self.tag_by_name[name] = tag
            elif category_name and tag.category_id is None:
                self.enforce_once('tags.change_tag', '无权修改标签分类')
                tag.category_id = self.resolve_category_id(category_name)
                tag.save(update_fields=['category'])
            tag_ids.append(tag.id)
        return tag_ids


def make_enforce_once(request) -> Callable[[str, str], None]:
    """Return a per-request permission checker that enforces each perm at most once."""
    from apps.authorization.engine import get_engine

    checked_perms: set[str] = set()

    def enforce_once(perm: str, error_message: str) -> None:
        if perm not in checked_perms:
            get_engine(request).enforce(perm, error_message=error_message)
            checked_perms.add(perm)

    return enforce_once


def bulk_update_resource_tags(
    resources,
    *,
    user,
    update_space: bool = False,
    space_tag_id: Optional[int] = None,
    add_tag_ids: Optional[list[int]] = None,
    before_update: Optional[Callable[[object], None]] = None,
) -> int:
    """批量更新资源的空间与追加标签，返回实际发生变更的数量。"""
    if update_space and space_tag_id is not None:
        get_space_tag_or_error(space_tag_id)
    validated_add_tag_ids = get_tag_ids_or_error(add_tag_ids or [])

    updated_count = 0
    for resource in resources:
        if before_update is not None:
            before_update(resource)
        update_fields: list[str] = []
        if update_space and resource.space_tag_id != space_tag_id:
            resource.space_tag_id = space_tag_id
            update_fields.append('space_tag')
        tags_added = False
        if validated_add_tag_ids:
            existing_ids = {t.id for t in resource.tags.all()}
            new_tag_ids = [tid for tid in validated_add_tag_ids if tid not in existing_ids]
            if new_tag_ids:
                resource.tags.add(*new_tag_ids)
                tags_added = True
        if update_fields or tags_added:
            resource.updated_by = user
            update_fields.extend(['updated_by', 'updated_at'])
            resource.save(update_fields=update_fields)
            updated_count += 1
    return updated_count
