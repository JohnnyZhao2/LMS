"""Serializers for knowledge management."""

from rest_framework import serializers

from apps.tags.serializers import TagSimpleSerializer

from .models import Knowledge, sanitize_steps_html


class RelatedLinkSerializer(serializers.Serializer):
    title = serializers.CharField(
        required=False,
        allow_blank=True,
        allow_null=True,
        max_length=200,
        trim_whitespace=True,
    )
    url = serializers.URLField(max_length=500)


def _normalize_related_links(related_links):
    if related_links is None:
        return None

    normalized_links = []
    seen_urls = set()
    for item in related_links:
        title = (item.get('title') or '').strip()
        url = item['url'].strip()
        if url in seen_urls:
            continue
        seen_urls.add(url)
        normalized_links.append({'title': title, 'url': url})
    return normalized_links


def _normalize_knowledge_payload(attrs, *, normalize_missing_title: bool = False):
    if 'title' in attrs and attrs['title'] is None:
        attrs['title'] = ''
    elif normalize_missing_title and attrs.get('title') is None:
        attrs['title'] = ''
    if 'external_key' in attrs:
        attrs['external_key'] = str(attrs['external_key'] or '').strip() or None
    for text_field in ('summary', 'risk_level', 'required_auth', 'owner'):
        if text_field in attrs:
            attrs[text_field] = str(attrs[text_field] or '').strip()
    if 'content' in attrs and attrs['content'] is not None:
        attrs['content'] = sanitize_steps_html(str(attrs['content']))
    if 'external_doc_url' in attrs and attrs['external_doc_url'] is not None:
        attrs['external_doc_url'] = str(attrs['external_doc_url']).strip()
    if 'related_links' in attrs:
        attrs['related_links'] = _normalize_related_links(attrs['related_links'])
    return attrs


class KnowledgeListSerializer(serializers.Serializer):
    """列表/仪表盘：只下发 content_preview，不下发完整 content。"""

    id = serializers.IntegerField(read_only=True)
    external_key = serializers.CharField(read_only=True, allow_null=True, default=None)
    title = serializers.CharField(read_only=True)
    summary = serializers.CharField(read_only=True, default='')
    space_tag = serializers.SerializerMethodField()
    external_doc_url = serializers.CharField(read_only=True)
    related_links = RelatedLinkSerializer(many=True, read_only=True)
    view_count = serializers.IntegerField(read_only=True, required=False)
    is_pinned = serializers.SerializerMethodField()
    content_preview = serializers.CharField(read_only=True)
    created_by_name = serializers.SerializerMethodField()
    updated_by_name = serializers.SerializerMethodField()
    created_at = serializers.DateTimeField(read_only=True)
    updated_at = serializers.DateTimeField(read_only=True)

    def get_space_tag(self, obj):
        if hasattr(obj, 'space_tag'):
            return TagSimpleSerializer(obj.space_tag).data if obj.space_tag else None
        space_tag_name = getattr(obj, 'space_tag_name', '')
        if not space_tag_name:
            return None
        return {'id': None, 'name': space_tag_name, 'tag_type': 'SPACE'}

    def get_is_pinned(self, obj):
        return bool(getattr(obj, 'pinned_at', None))

    def get_created_by_name(self, obj):
        created_by = getattr(obj, 'created_by', None)
        return created_by.username if created_by else None

    def get_updated_by_name(self, obj):
        updated_by = getattr(obj, 'updated_by', None)
        return updated_by.username if updated_by else None


class KnowledgeDetailSerializer(KnowledgeListSerializer):
    content = serializers.CharField(read_only=True)
    tags = serializers.SerializerMethodField()
    risk_level = serializers.CharField(read_only=True, default='')
    required_auth = serializers.CharField(read_only=True, default='')
    owner = serializers.CharField(read_only=True, default='')
    doc_siblings = serializers.SerializerMethodField()

    def get_tags(self, obj):
        if hasattr(obj, 'tags'):
            return TagSimpleSerializer(obj.tags.all(), many=True).data
        return getattr(obj, 'tags_json', [])

    def get_doc_siblings(self, obj):
        if not isinstance(obj, Knowledge) or not obj.external_doc_url:
            return []
        rows = (
            Knowledge.objects.filter(external_doc_url=obj.external_doc_url)
            .prefetch_related('tags')
            .order_by('id')
        )
        siblings = [
            {
                'id': item.id,
                'title': item.title or '未命名知识',
                'section': next((t.name for t in item.tags.all() if t.category == '所属系统'), ''),
            }
            for item in rows
        ]
        return siblings if len(siblings) > 1 else []


class KnowledgeUpdateSerializer(serializers.ModelSerializer):
    external_key = serializers.CharField(required=False, allow_blank=True, allow_null=True, max_length=100)
    title = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    summary = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    risk_level = serializers.CharField(required=False, allow_blank=True, allow_null=True, max_length=50)
    required_auth = serializers.CharField(required=False, allow_blank=True, allow_null=True, max_length=200)
    owner = serializers.CharField(required=False, allow_blank=True, allow_null=True, max_length=100)
    space_tag_id = serializers.IntegerField(write_only=True, required=False, allow_null=True)
    tag_ids = serializers.ListField(
        child=serializers.IntegerField(),
        write_only=True,
        required=False,
    )
    related_links = RelatedLinkSerializer(many=True, required=False)
    content = serializers.CharField(required=False, allow_blank=True)
    external_doc_url = serializers.URLField(required=False, allow_blank=True, max_length=500)
    is_pinned = serializers.BooleanField(write_only=True, required=False)

    class Meta:
        model = Knowledge
        fields = [
            'external_key', 'title', 'summary', 'risk_level', 'required_auth', 'owner',
            'space_tag_id', 'tag_ids', 'related_links', 'content', 'external_doc_url', 'is_pinned',
        ]

    def validate(self, attrs):
        return _normalize_knowledge_payload(attrs)


class KnowledgeCreateSerializer(KnowledgeUpdateSerializer):
    def validate(self, attrs):
        attrs.pop('is_pinned', None)
        attrs.setdefault('title', '')
        attrs.setdefault('summary', '')
        attrs.setdefault('risk_level', '')
        attrs.setdefault('required_auth', '')
        attrs.setdefault('owner', '')
        attrs.setdefault('tag_ids', [])
        attrs.setdefault('related_links', [])
        attrs.setdefault('content', '')
        attrs.setdefault('external_doc_url', '')
        return _normalize_knowledge_payload(attrs, normalize_missing_title=True)


class ImportTagItemSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=100, trim_whitespace=True)
    category = serializers.CharField(
        required=False,
        allow_blank=True,
        allow_null=True,
        max_length=50,
        default='',
        trim_whitespace=True,
    )


class KnowledgeImportItemSerializer(serializers.Serializer):
    row_number = serializers.IntegerField(min_value=1)
    external_key = serializers.CharField(required=False, allow_blank=True, allow_null=True, max_length=100, default='', trim_whitespace=True)
    title = serializers.CharField(required=False, allow_blank=True, allow_null=True, default='')
    summary = serializers.CharField(required=False, allow_blank=True, allow_null=True, default='')
    risk_level = serializers.CharField(required=False, allow_blank=True, allow_null=True, max_length=50, default='', trim_whitespace=True)
    required_auth = serializers.CharField(required=False, allow_blank=True, allow_null=True, max_length=200, default='', trim_whitespace=True)
    owner = serializers.CharField(required=False, allow_blank=True, allow_null=True, max_length=100, default='', trim_whitespace=True)
    space_name = serializers.CharField(required=False, allow_blank=True, max_length=100, default='', trim_whitespace=True)
    tag_items = ImportTagItemSerializer(many=True, required=False, default=list)
    related_links = RelatedLinkSerializer(many=True, required=False, default=list)
    content = serializers.CharField(required=False, allow_blank=True, default='')
    external_doc_url = serializers.URLField(required=False, allow_blank=True, max_length=500, default='')

    def validate(self, attrs):
        _normalize_knowledge_payload(attrs, normalize_missing_title=True)
        attrs['space_name'] = str(attrs.get('space_name') or '').strip()
        normalized_tag_items = []
        seen_names = set()
        for item in (attrs.get('tag_items') or []):
            name = str(item.get('name') or '').strip()
            category = str(item.get('category') or '').strip()
            if not name or name in seen_names:
                continue
            seen_names.add(name)
            normalized_tag_items.append({'name': name, 'category': category})
        attrs['tag_items'] = normalized_tag_items
        return attrs


IMPORT_MAPPABLE_FIELDS = (
    'external_key', 'title', 'summary', 'space', 'tags',
    'content', 'url', 'related_links', 'risk_level', 'required_auth', 'owner',
)


class KnowledgeBulkImportSerializer(serializers.Serializer):
    items = KnowledgeImportItemSerializer(many=True, allow_empty=False)
    mapped_fields = serializers.ListField(
        child=serializers.ChoiceField(choices=IMPORT_MAPPABLE_FIELDS),
        required=False,
    )
    dry_run = serializers.BooleanField(required=False, default=False)


class KnowledgeBulkDeleteSerializer(serializers.Serializer):
    ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        allow_empty=False,
    )


class KnowledgeBulkUpdateSerializer(serializers.Serializer):
    ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        allow_empty=False,
    )
    update_space = serializers.BooleanField(required=False, default=False)
    space_tag_id = serializers.IntegerField(required=False, allow_null=True, min_value=1)
    add_tag_ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        required=False,
        default=list,
    )
