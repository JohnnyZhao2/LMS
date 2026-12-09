"""Serializers for question management."""

from rest_framework import serializers

from apps.tags.serializers import ImportTagItemSerializer, TagSimpleSerializer

from .models import Question


class QuestionSerializer(serializers.ModelSerializer):
    created_by_name = serializers.CharField(source='created_by.username', read_only=True)
    updated_by_name = serializers.CharField(source='updated_by.username', read_only=True, allow_null=True)
    question_type_display = serializers.CharField(source='get_question_type_display', read_only=True)
    options = serializers.JSONField(read_only=True)
    answer = serializers.JSONField(read_only=True)
    space_tag = TagSimpleSerializer(read_only=True)
    tags = TagSimpleSerializer(many=True, read_only=True)
    usage_count = serializers.SerializerMethodField()

    class Meta:
        model = Question
        fields = [
            'id',
            'content',
            'question_type',
            'question_type_display',
            'options',
            'answer',
            'explanation',
            'space_tag',
            'tags',
            'usage_count',
            'created_by_name',
            'updated_by_name',
            'created_at',
            'updated_at',
        ]

    def get_usage_count(self, obj) -> int:
        annotated_value = getattr(obj, 'usage_count', None)
        if annotated_value is not None:
            return annotated_value
        return obj.quiz_uses.count()


class QuestionCreateSerializer(serializers.Serializer):
    content = serializers.CharField()
    question_type = serializers.ChoiceField(choices=Question.QUESTION_TYPE_CHOICES)
    options = serializers.JSONField(required=False)
    answer = serializers.JSONField(required=False)
    explanation = serializers.CharField(required=False, allow_blank=True, default='')
    space_tag_id = serializers.IntegerField(write_only=True, required=False, allow_null=True)
    tag_ids = serializers.ListField(child=serializers.IntegerField(), write_only=True, required=False, default=list)


class QuestionUpdateSerializer(serializers.Serializer):
    content = serializers.CharField(required=False)
    question_type = serializers.ChoiceField(choices=Question.QUESTION_TYPE_CHOICES, required=False)
    options = serializers.JSONField(required=False)
    answer = serializers.JSONField(required=False)
    explanation = serializers.CharField(required=False, allow_blank=True)
    space_tag_id = serializers.IntegerField(write_only=True, required=False, allow_null=True)
    tag_ids = serializers.ListField(child=serializers.IntegerField(), write_only=True, required=False)


class QuestionBulkImportItemSerializer(serializers.Serializer):
    row_number = serializers.IntegerField(min_value=1)
    content = serializers.CharField(required=False, allow_blank=True, default='')
    question_type = serializers.CharField(required=False, allow_blank=True, default='')
    options = serializers.JSONField(required=False, default=list)
    answer = serializers.JSONField(required=False, allow_null=True, default=None)
    explanation = serializers.CharField(required=False, allow_blank=True, default='')
    space_name = serializers.CharField(max_length=100, required=False, allow_blank=True, default='')
    tag_items = ImportTagItemSerializer(many=True, required=False, default=list)


class QuestionBulkImportSerializer(serializers.Serializer):
    items = QuestionBulkImportItemSerializer(many=True, allow_empty=False, max_length=2000)
    dry_run = serializers.BooleanField(required=False, default=False)


class QuestionIdsSerializer(serializers.Serializer):
    ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        allow_empty=False,
        max_length=500,
    )


class QuestionBulkUpdateSerializer(QuestionIdsSerializer):
    update_space = serializers.BooleanField(required=False, default=False)
    space_tag_id = serializers.IntegerField(required=False, allow_null=True, default=None)
    add_tag_ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        required=False,
        default=list,
    )


class QuestionRandomPickSerializer(serializers.Serializer):
    space_tag_id = serializers.IntegerField(required=False, allow_null=True, default=None)
    tag_ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        required=False,
        default=list,
    )
    exclude_ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        required=False,
        default=list,
    )
    counts = serializers.DictField(
        child=serializers.IntegerField(min_value=0, max_value=200),
        required=False,
        default=dict,
    )
    dry_run = serializers.BooleanField(required=False, default=False)
