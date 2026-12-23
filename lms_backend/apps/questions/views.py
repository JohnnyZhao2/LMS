"""题目视图。"""

from drf_spectacular.utils import OpenApiParameter, OpenApiResponse, extend_schema
from rest_framework.permissions import IsAuthenticated

from apps.authorization.engine import get_engine
from core.base_view import BaseAPIView
from core.pagination import StandardResultsSetPagination
from core.query_params import parse_int_list_query_param, parse_int_query_param
from core.responses import created_response, no_content_response, success_response

from .serializers import (
    QuestionBulkImportSerializer,
    QuestionBulkUpdateSerializer,
    QuestionCreateSerializer,
    QuestionIdsSerializer,
    QuestionRandomPickSerializer,
    QuestionSerializer,
    QuestionUpdateSerializer,
)
from .services import QuestionService


class QuestionListCreateView(BaseAPIView):
    permission_classes = [IsAuthenticated]
    pagination_class = StandardResultsSetPagination
    service_class = QuestionService

    @extend_schema(
        summary='获取题目列表',
        description='获取所有题目，支持类型、标签筛选',
        parameters=[
            OpenApiParameter(name='question_type', type=str, description='题目类型'),
            OpenApiParameter(name='tag_ids', type=str, description='标签 ID 列表（逗号分隔）'),
            OpenApiParameter(name='exclude_ids', type=str, description='排除的题目 ID 列表（逗号分隔）'),
            OpenApiParameter(name='search', type=str, description='搜索题目内容'),
            OpenApiParameter(name='created_by', type=int, description='创建者ID'),
            OpenApiParameter(name='space_tag_id', type=int, description='space ID'),
            OpenApiParameter(name='page', type=int, description='页码'),
            OpenApiParameter(name='page_size', type=int, description='每页数量'),
        ],
        responses={200: QuestionSerializer(many=True)},
        tags=['题库管理'],
    )
    def get(self, request):
        get_engine(request).require_permission('questions.view_question', error_message='无权查看题目列表')
        filters = {}
        if request.query_params.get('question_type'):
            filters['question_type'] = request.query_params.get('question_type')
        created_by_id = parse_int_query_param(request=request, name='created_by', minimum=1)
        if created_by_id is not None:
            filters['created_by_id'] = created_by_id
        space_tag_id = parse_int_query_param(request=request, name='space_tag_id', minimum=1)
        if space_tag_id is not None:
            filters['space_tag_id'] = space_tag_id
        tag_ids = parse_int_list_query_param(request=request, name='tag_ids', minimum=1, strict=True)
        if tag_ids:
            filters['tag_ids'] = tag_ids
        exclude_ids = parse_int_list_query_param(request=request, name='exclude_ids', minimum=1, strict=False)
        if exclude_ids:
            filters['exclude_ids'] = exclude_ids
        search = request.query_params.get('search')

        queryset = self.service.get_queryset(
            filters=filters if filters else None,
            search=search,
            ordering='-created_at',
        )
        paginator = self.pagination_class()
        page = paginator.paginate_queryset(queryset, request)
        serializer = QuestionSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)

    @extend_schema(
        summary='创建题目',
        description='创建新题目（导师/室经理/管理员）',
        request=QuestionCreateSerializer,
        responses={
            201: QuestionSerializer,
            400: OpenApiResponse(description='参数错误'),
            403: OpenApiResponse(description='无权限'),
        },
        tags=['题库管理'],
    )
    def post(self, request):
        get_engine(request).enforce('questions.add_question', error_message='无权创建题目')
        serializer = QuestionCreateSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        question = self.service.create(data=serializer.validated_data)
        return created_response(QuestionSerializer(question).data)


class QuestionBulkImportView(BaseAPIView):
    permission_classes = [IsAuthenticated]
    service_class = QuestionService

    @extend_schema(summary='批量导入题目', request=QuestionBulkImportSerializer, tags=['题库管理'])
    def post(self, request):
        get_engine(request).enforce('questions.add_question', error_message='无权导入题目')
        serializer = QuestionBulkImportSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        if data.get('dry_run'):
            return success_response(self.service.preview_bulk_import(items=data['items']))
        result = self.service.bulk_import(items=data['items'])
        return success_response({
            **result,
            'questions': QuestionSerializer(result['questions'], many=True).data,
        })


class QuestionBulkUpdateView(BaseAPIView):
    permission_classes = [IsAuthenticated]
    service_class = QuestionService

    @extend_schema(summary='批量更新题目', request=QuestionBulkUpdateSerializer, tags=['题库管理'])
    def post(self, request):
        get_engine(request).require_permission('questions.change_question', error_message='无权批量更新题目')
        serializer = QuestionBulkUpdateSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        return success_response(self.service.bulk_update(**serializer.validated_data))


class QuestionBulkDeleteView(BaseAPIView):
    permission_classes = [IsAuthenticated]
    service_class = QuestionService

    @extend_schema(summary='批量删除题目', request=QuestionIdsSerializer, tags=['题库管理'])
    def post(self, request):
        get_engine(request).require_permission('questions.delete_question', error_message='无权批量删除题目')
        serializer = QuestionIdsSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        return success_response(self.service.bulk_delete(**serializer.validated_data))


class QuestionRandomPickView(BaseAPIView):
    permission_classes = [IsAuthenticated]
    service_class = QuestionService

    @extend_schema(summary='按规则随机抽题', request=QuestionRandomPickSerializer, tags=['题库管理'])
    def post(self, request):
        get_engine(request).require_permission('questions.view_question', error_message='无权查看题目')
        serializer = QuestionRandomPickSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        result = self.service.random_pick(**serializer.validated_data)
        return success_response({
            'available': result['available'],
            'questions': QuestionSerializer(result['questions'], many=True).data,
        })


class QuestionDetailView(BaseAPIView):
    permission_classes = [IsAuthenticated]
    service_class = QuestionService

    @extend_schema(
        summary='获取题目详情',
        description='获取指定题目的详细信息',
        responses={
            200: QuestionSerializer,
            404: OpenApiResponse(description='题目不存在'),
        },
        tags=['题库管理'],
    )
    def get(self, request, pk):
        question = self.service.get_by_id(pk)
        get_engine(request).enforce(
            'questions.view_question',
            resource=question,
            error_message='无权查看题目详情',
        )
        return success_response(QuestionSerializer(question).data)

    @extend_schema(
        summary='更新题目',
        description='更新题目信息',
        request=QuestionUpdateSerializer,
        responses={
            200: QuestionSerializer,
            400: OpenApiResponse(description='参数错误'),
            403: OpenApiResponse(description='无权限'),
            404: OpenApiResponse(description='题目不存在'),
        },
        tags=['题库管理'],
    )
    def patch(self, request, pk):
        serializer = QuestionUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        updated_question = self.service.update(pk=pk, data=serializer.validated_data)
        return success_response(QuestionSerializer(updated_question).data)

    @extend_schema(
        summary='删除题目',
        description='删除题目',
        responses={
            200: OpenApiResponse(description='删除成功'),
            403: OpenApiResponse(description='无权限'),
            404: OpenApiResponse(description='题目不存在'),
        },
        tags=['题库管理'],
    )
    def delete(self, request, pk):
        self.service.delete(pk=pk)
        return no_content_response()
