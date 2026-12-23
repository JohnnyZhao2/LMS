import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { invalidateAfterQuestionMutation } from '@/lib/cache-invalidation';
import { queryKeys } from '@/lib/query-keys';
import type { XlsxBulkImportResult } from '@/lib/xlsx-import';
import type { QuestionCreateRequest, Question } from '@/types/question';

export interface QuestionBulkImportTagItem {
  name: string;
  category?: string;
}

export interface QuestionBulkImportItem {
  row_number: number;
  content: string;
  question_type: string;
  options?: Array<{ key: string; value: string }>;
  answer?: string | string[] | null;
  explanation?: string;
  space_name?: string;
  tag_items?: QuestionBulkImportTagItem[];
}

export interface QuestionBulkImportResult extends XlsxBulkImportResult {
  questions?: Question[];
}

/**
 * 批量导入题目
 */
export const useBulkImportQuestions = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: { items: QuestionBulkImportItem[]; dry_run?: boolean }) =>
      apiClient.post<QuestionBulkImportResult>('/questions/import/', data),
    onSuccess: (_data, variables) => {
      if (variables.dry_run) return;
      return invalidateAfterQuestionMutation(queryClient);
    },
  });
};

/**
 * 创建题目
 */
export const useCreateQuestion = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: QuestionCreateRequest) => apiClient.post<Question>('/questions/', data),
    onSuccess: () => invalidateAfterQuestionMutation(queryClient),
  });
};

/**
 * 更新题目
 */
export const useUpdateQuestion = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<QuestionCreateRequest> }) =>
      apiClient.patch<Question>(`/questions/${id}/`, data),
    onSuccess: () => invalidateAfterQuestionMutation(queryClient),
  });
};

/**
 * 删除题目
 */
export const useDeleteQuestion = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => apiClient.delete(`/questions/${id}/`),
    onSuccess: () => invalidateAfterQuestionMutation(queryClient),
  });
};

export interface QuestionBulkUpdateRequest {
  ids: number[];
  update_space?: boolean;
  space_tag_id?: number | null;
  add_tag_ids?: number[];
}

export const useBulkUpdateQuestions = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: QuestionBulkUpdateRequest) =>
      apiClient.post<{ updated: number }>('/questions/bulk-update/', data),
    onSuccess: () => invalidateAfterQuestionMutation(queryClient),
  });
};

export const useBulkDeleteQuestions = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: { ids: number[] }) =>
      apiClient.post<{ deleted: number; skipped: Array<{ id: number; reason: string }> }>(
        '/questions/bulk-delete/',
        data,
      ),
    onSuccess: () => invalidateAfterQuestionMutation(queryClient),
  });
};

export interface QuestionRandomPickRequest {
  space_tag_id?: number | null;
  tag_ids?: number[];
  exclude_ids?: number[];
  counts?: Partial<Record<string, number>>;
  dry_run?: boolean;
}

export interface QuestionRandomPickResponse {
  available: Record<string, number>;
  questions: Question[];
}

export const postRandomPickQuestions = (data: QuestionRandomPickRequest) =>
  apiClient.post<QuestionRandomPickResponse>('/questions/random/', data);

export const useRandomPickQuestions = () => {
  return useMutation({
    mutationFn: postRandomPickQuestions,
  });
};

export const useRandomPickAvailable = ({
  spaceTagId,
  tagIds,
  excludeIds,
  enabled,
}: {
  spaceTagId?: number;
  tagIds: number[];
  excludeIds: number[];
  enabled: boolean;
}) => {
  const sortedTagIds = [...tagIds].sort((a, b) => a - b);
  const sortedExcludeIds = [...excludeIds].sort((a, b) => a - b);

  return useQuery({
    queryKey: queryKeys.questions.randomAvailable({
      spaceTagId,
      tagIds: sortedTagIds,
      excludeIds: sortedExcludeIds,
    }),
    queryFn: () =>
      postRandomPickQuestions({
        space_tag_id: spaceTagId ?? null,
        tag_ids: sortedTagIds,
        exclude_ids: sortedExcludeIds,
        dry_run: true,
      }),
    enabled,
  });
};
