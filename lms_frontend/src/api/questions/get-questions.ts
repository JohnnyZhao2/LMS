import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { buildQueryString, buildPaginationParams } from '@/lib/api-utils';
import { queryKeys } from '@/lib/query-keys';
import type { QuestionType, PaginatedResponse } from '@/types/common';
import type { Question } from '@/types/question';

interface GetQuestionsParams {
  page?: number;
  pageSize?: number;
  questionType?: QuestionType;
  search?: string;
  spaceTagId?: number;
  tagIds?: number[];
  excludeIds?: number[];
  enabled?: boolean;
}

/**
 * 获取题目列表
 */
export const useQuestions = (params: GetQuestionsParams = {}) => {
  const {
    page = 1,
    pageSize = 20,
    questionType,
    search,
    spaceTagId,
    tagIds,
    excludeIds,
    enabled = true,
  } = params;
  const normalizedTagIds =
    tagIds && tagIds.length > 0 ? [...tagIds].sort((a, b) => a - b) : undefined;
  const normalizedExcludeIds =
    excludeIds && excludeIds.length > 0 ? [...excludeIds].sort((a, b) => a - b) : undefined;

  return useQuery({
    queryKey: queryKeys.questions.list({
      page,
      pageSize,
      questionType,
      search,
      spaceTagId,
      tagIds: normalizedTagIds,
      excludeIds: normalizedExcludeIds,
    }),
    queryFn: () => {
      const queryParams = {
        ...buildPaginationParams(page, pageSize),
        ...(questionType && { question_type: questionType }),
        ...(search && { search }),
        ...(spaceTagId && { space_tag_id: String(spaceTagId) }),
        ...(normalizedTagIds && { tag_ids: normalizedTagIds.join(',') }),
        ...(normalizedExcludeIds && { exclude_ids: normalizedExcludeIds.join(',') }),
      };
      const queryString = buildQueryString(queryParams);
      return apiClient.get<PaginatedResponse<Question>>(`/questions/${queryString}`);
    },
    enabled,
    // 保持之前的数据，避免翻页时闪烁
    placeholderData: (previousData) => previousData,
  });
};
