"""Knowledge selectors."""

from collections import defaultdict
from typing import Optional

from django.db.models import Prefetch, Q, QuerySet

from apps.tags.models import Tag

from .models import Knowledge


def knowledge_base_queryset() -> QuerySet:
    return Knowledge.objects.select_related(
        'created_by',
        'updated_by',
        'space_tag',
    ).prefetch_related(
        Prefetch('tags', queryset=Tag.objects.select_related('category')),
    )


def get_knowledge_by_id(pk: int) -> Optional[Knowledge]:
    return knowledge_base_queryset().filter(pk=pk).first()


def get_knowledge_queryset(
    filters: dict = None,
    search: str = None,
    ordering: str = '-updated_at',
) -> QuerySet:
    qs = knowledge_base_queryset()
    if filters:
        if filters.get('pinned'):
            qs = qs.filter(pinned_at__isnull=False)
            ordering = '-pinned_at'
        if filters.get('space_tag_id') is not None:
            qs = qs.filter(space_tag_id=filters['space_tag_id'])
        if filters.get('tag_ids'):
            by_category: dict[str, list[int]] = defaultdict(list)
            for tid, cat_id in Tag.objects.filter(id__in=filters['tag_ids']).values_list('id', 'category_id'):
                key = str(cat_id) if cat_id is not None else f'__single_{tid}'
                by_category[key].append(tid)
            for cat_tids in by_category.values():
                qs = qs.filter(tags__id__in=cat_tids)
    if search:
        qs = qs.filter(
            Q(title__icontains=search)
            | Q(external_key__icontains=search)
            | Q(summary__icontains=search)
            | Q(content__icontains=search)
            | Q(risk_level__icontains=search)
            | Q(required_auth__icontains=search)
            | Q(owner__icontains=search)
            | Q(tags__name__icontains=search)
            | Q(tags__category__name__icontains=search)
            | Q(space_tag__name__icontains=search)
        )
    if ordering:
        # -id：同秒更新时新建/后写入的仍靠前
        qs = qs.order_by(ordering, '-id')
    return qs.distinct()
