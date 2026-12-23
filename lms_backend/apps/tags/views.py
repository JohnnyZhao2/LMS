from drf_spectacular.utils import OpenApiParameter, OpenApiResponse, extend_schema
from rest_framework import serializers
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.authorization.engine import get_engine
from core.query_params import parse_int_list_query_param, parse_int_query_param
from core.responses import created_response, list_response, no_content_response, success_response

from .serializers import TagCategorySerializer, TagSerializer
from .services import (
    TagCategoryService,
    TagService,
    enforce_tag_view_permission,
)


class TagListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        summary='获取标签列表',
        parameters=[
            OpenApiParameter(name='tag_type', type=str, description='标签类型（SPACE/TAG）'),
            OpenApiParameter(name='search', type=str, description='搜索关键词'),
            OpenApiParameter(name='category_id', type=int, description='标签分类ID（0表示未分类）'),
            OpenApiParameter(name='limit', type=int, description='返回数量限制（不传则返回全量）'),
            OpenApiParameter(name='used_by', type=str, description='按使用模块过滤（knowledge/question）'),
            OpenApiParameter(name='space_tag_id', type=int, description='按空间标签筛选已关联的二级标签'),
            OpenApiParameter(name='include_usage', type=bool, description='是否返回使用次数统计'),
        ],
        responses={200: TagSerializer(many=True)},
        tags=['标签管理'],
    )
    def get(self, request):
        tag_type = request.query_params.get('tag_type', '').strip() or None
        search = request.query_params.get('search', '').strip() or None
        category_id = parse_int_query_param(
            request=request,
            name='category_id',
            default=None,
            minimum=0,
        )
        used_by = request.query_params.get('used_by', '').strip() or None
        space_tag_id = parse_int_query_param(
            request=request,
            name='space_tag_id',
            default=None,
            minimum=1,
        )
        tag_ids = parse_int_list_query_param(request=request, name='tag_ids', minimum=1, strict=False) or None
        knowledge_search = (request.query_params.get('knowledge_search') or '').strip() or None
        used_only = (request.query_params.get('used_only') or '').strip().lower() in ('true', '1')
        include_usage = (request.query_params.get('include_usage') or '').strip().lower() in ('true', '1')
        enforce_tag_view_permission(
            request,
            '无权查看标签列表',
            tag_type=tag_type,
            used_by=used_by,
        )
        service = TagService(request)
        limit = parse_int_query_param(
            request=request,
            name='limit',
            default=None,
            minimum=1,
            maximum=2000,
        )
        queryset = service.list(
            tag_type=tag_type,
            search=search,
            category_id=category_id,
            used_by=used_by,
            space_tag_id=space_tag_id,
            tag_ids=tag_ids,
            knowledge_search=knowledge_search,
            used_only=used_only,
            include_usage=include_usage,
            limit=limit,
        )
        serializer = TagSerializer(queryset, many=True)
        return list_response(serializer.data)

    @extend_schema(
        summary='创建标签',
        request=TagSerializer,
        responses={201: TagSerializer},
        tags=['标签管理'],
    )
    def post(self, request):
        get_engine(request).enforce('tags.add_tag', error_message='无权创建标签')
        serializer = TagSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        service = TagService(request)
        tag = service.create(serializer.validated_data)
        return created_response(TagSerializer(tag).data)


class TagDetailView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        summary='更新标签',
        request=TagSerializer,
        responses={200: TagSerializer},
        tags=['标签管理'],
    )
    def patch(self, request, pk):
        get_engine(request).enforce('tags.change_tag', error_message='无权更新标签')
        serializer = TagSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        service = TagService(request)
        tag = service.update(pk, serializer.validated_data)
        return success_response(TagSerializer(tag).data)

    @extend_schema(
        summary='删除标签',
        responses={200: OpenApiResponse(description='删除成功')},
        tags=['标签管理'],
    )
    def delete(self, request, pk):
        get_engine(request).enforce('tags.delete_tag', error_message='无权删除标签')
        service = TagService(request)
        service.delete(pk)
        return no_content_response()


class TagMergeSerializer(serializers.Serializer):
    source_tag_ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        allow_empty=False,
    )
    merged_name = serializers.CharField(max_length=100)
    category_id = serializers.IntegerField(required=False, allow_null=True, min_value=1)


class TagReorderSerializer(serializers.Serializer):
    ordered_tag_ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        allow_empty=False,
    )


class TagBulkCategorySerializer(serializers.Serializer):
    tag_ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        allow_empty=False,
    )
    category_id = serializers.IntegerField(required=False, allow_null=True, min_value=1, default=None)


class TagCategoryReorderSerializer(serializers.Serializer):
    ordered_category_ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        allow_empty=False,
    )


class TagCategoryListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(summary='获取标签分类列表', tags=['标签管理'])
    def get(self, request):
        enforce_tag_view_permission(request, '无权查看标签分类列表')
        serializer = TagCategorySerializer(TagCategoryService(request).list(), many=True)
        return list_response(serializer.data)

    @extend_schema(summary='创建标签分类', tags=['标签管理'])
    def post(self, request):
        get_engine(request).enforce('tags.add_tag', error_message='无权创建标签分类')
        serializer = TagCategorySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        category = TagCategoryService(request).create(serializer.validated_data)
        return created_response(TagCategorySerializer(category).data)


class TagCategoryDetailView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(summary='更新标签分类', tags=['标签管理'])
    def patch(self, request, pk):
        get_engine(request).enforce('tags.change_tag', error_message='无权更新标签分类')
        serializer = TagCategorySerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        category = TagCategoryService(request).update(pk, serializer.validated_data)
        return success_response(TagCategorySerializer(category).data)

    @extend_schema(summary='删除标签分类', tags=['标签管理'])
    def delete(self, request, pk):
        get_engine(request).enforce('tags.delete_tag', error_message='无权删除标签分类')
        TagCategoryService(request).delete(pk)
        return no_content_response()


class TagCategoryReorderView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(summary='重排标签分类', tags=['标签管理'])
    def post(self, request):
        get_engine(request).enforce('tags.change_tag', error_message='无权调整标签分类顺序')
        serializer = TagCategoryReorderSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        TagCategoryService(request).reorder(serializer.validated_data['ordered_category_ids'])
        return success_response()


class TagMergeView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        summary='合并标签',
        request=TagMergeSerializer,
        responses={200: TagSerializer},
        tags=['标签管理'],
    )
    def post(self, request):
        get_engine(request).enforce('tags.change_tag', error_message='无权合并标签')
        serializer = TagMergeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        service = TagService(request)
        tag = service.merge(**serializer.validated_data)
        return success_response(TagSerializer(tag).data)


class TagReorderView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        summary='重排空间标签',
        request=TagReorderSerializer,
        responses={200: OpenApiResponse(description='重排成功')},
        tags=['标签管理'],
    )
    def post(self, request):
        get_engine(request).enforce('tags.change_tag', error_message='无权调整空间标签顺序')
        serializer = TagReorderSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        service = TagService(request)
        service.reorder_spaces(serializer.validated_data['ordered_tag_ids'])
        return success_response()


class TagBulkCategoryView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(summary='批量移动标签分组', tags=['标签管理'])
    def post(self, request):
        get_engine(request).enforce('tags.change_tag', error_message='无权修改标签分组')
        serializer = TagBulkCategorySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = TagService(request).bulk_set_category(
            serializer.validated_data['tag_ids'],
            serializer.validated_data['category_id'],
        )
        return success_response({'updated': updated})
