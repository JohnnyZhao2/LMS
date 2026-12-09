from rest_framework import serializers

from .models import Tag


class TagSerializer(serializers.ModelSerializer):
    tag_type_display = serializers.CharField(source='get_tag_type_display', read_only=True)
    knowledge_count = serializers.SerializerMethodField()

    class Meta:
        model = Tag
        fields = [
            'id',
            'name',
            'color',
            'tag_type',
            'tag_type_display',
            'category',
            'sort_order',
            'knowledge_count',
        ]
        read_only_fields = ['id']
        validators = []

    def get_knowledge_count(self, obj):
        return getattr(obj, 'knowledge_count', None)


class TagSimpleSerializer(serializers.ModelSerializer):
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
