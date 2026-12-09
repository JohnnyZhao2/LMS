"""
URL configuration for questions app.
"""
from django.urls import path

from .views import (
    QuestionBulkDeleteView,
    QuestionBulkImportView,
    QuestionBulkUpdateView,
    QuestionDetailView,
    QuestionListCreateView,
    QuestionRandomPickView,
)

urlpatterns = [
    # Question CRUD
    path('', QuestionListCreateView.as_view(), name='question-list-create'),
    path('import/', QuestionBulkImportView.as_view(), name='question-bulk-import'),
    path('bulk-update/', QuestionBulkUpdateView.as_view(), name='question-bulk-update'),
    path('bulk-delete/', QuestionBulkDeleteView.as_view(), name='question-bulk-delete'),
    path('random/', QuestionRandomPickView.as_view(), name='question-random-pick'),
    path('<int:pk>/', QuestionDetailView.as_view(), name='question-detail'),
]
