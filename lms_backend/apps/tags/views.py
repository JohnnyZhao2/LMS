from drf_spectacular.utils import OpenApiParameter, OpenApiResponse, extend_schema
from rest_framework import serializers
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.authorization.engine import get_engine
from core.query_params import parse_int_query_param
from core.responses import created_response, list_response, no_content_response, success_response

from .serializers import TagSerializer
from .services import (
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
            OpenApiParameter(name='limit', type=int, description='返回数量限制（不传则返回全量）'),
            OpenApiParameter(name='applicable_to', type=str, description='适用范围（knowledge/question）'),
            OpenApiParameter(name='space_tag_id', type=int, description='按空间标签筛选已关联的二级标签'),
        ],
        responses={200: TagSerializer(many=True)},
        tags=['标签管理'],
    )
    def get(self, request):
        tag_type = request.query_params.get('tag_type', '').strip() or None
        search = request.query_params.get('search', '').strip() or None
        applicable_to = request.query_params.get('applicable_to', '').strip() or None
        space_tag_id = parse_int_query_param(
            request=request,
            name='space_tag_id',
            default=None,
            minimum=1,
        )
        raw_tag_ids = (request.query_params.get('tag_ids') or '').strip()
        tag_ids = [int(p) for p in raw_tag_ids.split(',') if p.strip().isdigit() and int(p.strip()) >= 1] or None
        knowledge_search = (request.query_params.get('knowledge_search') or '').strip() or None
        used_only = (request.query_params.get('used_only') or '').strip().lower() in ('true', '1')
        enforce_tag_view_permission(
            request,
            '无权查看标签列表',
            tag_type=tag_type,
            applicable_to=applicable_to,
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
            applicable_to=applicable_to,
            space_tag_id=space_tag_id,
            tag_ids=tag_ids,
            knowledge_search=knowledge_search,
            used_only=used_only,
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


class TagReorderSerializer(serializers.Serializer):
    ordered_tag_ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        allow_empty=False,
    )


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
        tag = service.merge(
            serializer.validated_data['source_tag_ids'],
            serializer.validated_data['merged_name'],
        )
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
