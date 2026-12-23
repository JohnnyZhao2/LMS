from rest_framework import serializers

from .models import Tag, TagCategory


class TagCategorySimpleSerializer(serializers.ModelSerializer):
    class Meta:
        model = TagCategory
        fields = ['id', 'name', 'sort_order']


class TagCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = TagCategory
        fields = ['id', 'name', 'sort_order', 'created_at']
        read_only_fields = ['id', 'created_at']
        extra_kwargs = {'name': {'validators': []}}


class TagSerializer(serializers.ModelSerializer):
    tag_type_display = serializers.CharField(source='get_tag_type_display', read_only=True)
    category = TagCategorySimpleSerializer(read_only=True)
    category_id = serializers.IntegerField(write_only=True, required=False, allow_null=True)
    allow_reuse = serializers.BooleanField(write_only=True, required=False, default=True)
    knowledge_count = serializers.SerializerMethodField()
    usage_count = serializers.SerializerMethodField()

    class Meta:
        model = Tag
        fields = [
            'id',
            'name',
            'color',
            'tag_type',
            'tag_type_display',
            'category',
            'category_id',
            'allow_reuse',
            'sort_order',
            'knowledge_count',
            'usage_count',
            'created_at',
        ]
        read_only_fields = ['id', 'created_at']
        validators = []

    def get_knowledge_count(self, obj):
        return getattr(obj, 'knowledge_count', None)

    def get_usage_count(self, obj):
        return getattr(obj, 'usage_count', None)


class TagSimpleSerializer(serializers.ModelSerializer):
    category = TagCategorySimpleSerializer(read_only=True)

    class Meta:
        model = Tag
        fields = ['id', 'name', 'color', 'category']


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
