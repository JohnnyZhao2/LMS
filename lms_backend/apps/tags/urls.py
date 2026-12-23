from django.urls import path

from .views import (
    TagBulkCategoryView,
    TagCategoryDetailView,
    TagCategoryListCreateView,
    TagCategoryReorderView,
    TagDetailView,
    TagListCreateView,
    TagMergeView,
    TagReorderView,
)


urlpatterns = [
    path('', TagListCreateView.as_view(), name='tag-list-create'),
    path('categories/', TagCategoryListCreateView.as_view(), name='tag-category-list-create'),
    path('categories/reorder/', TagCategoryReorderView.as_view(), name='tag-category-reorder'),
    path('categories/<int:pk>/', TagCategoryDetailView.as_view(), name='tag-category-detail'),
    path('bulk-category/', TagBulkCategoryView.as_view(), name='tag-bulk-category'),
    path('merge/', TagMergeView.as_view(), name='tag-merge'),
    path('reorder/', TagReorderView.as_view(), name='tag-reorder'),
    path('<int:pk>/', TagDetailView.as_view(), name='tag-detail'),
]
