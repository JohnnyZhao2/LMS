import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { invalidateAfterTagMutation } from '@/lib/cache-invalidation';
import { apiClient } from '@/lib/api-client';
import { buildQueryString } from '@/lib/api-utils';
import { queryKeys } from '@/lib/query-keys';
import { useAuth } from '@/lib/auth';
import type { Tag, TagCategory, TagType } from '@/types/common';

interface GetTagsParams {
  tag_type?: TagType;
  search?: string;
  limit?: number;
  used_by?: 'knowledge' | 'question';
  space_tag_id?: number;
  tag_ids?: number[];
  knowledge_search?: string;
  used_only?: boolean;
  include_usage?: boolean;
  enabled?: boolean;
}

interface TagMutationPayload {
  name: string;
  tag_type: TagType;
  color?: string;
  category_id?: number | null;
  allow_reuse?: boolean;
  sort_order?: number;
}

interface MergeTagPayload {
  source_tag_ids: number[];
  merged_name: string;
  category_id?: number | null;
}

interface ReorderSpaceTagsPayload {
  ordered_tag_ids: number[];
}

interface TagCategoryMutationPayload {
  name: string;
  sort_order?: number;
}

interface ReorderTagCategoriesPayload {
  ordered_category_ids: number[];
}

const TAG_VIEW_IMPLYING_CAPS = [
  'tags.view_tag',
  'knowledge.add_knowledge',
  'knowledge.change_knowledge',
  'questions.view_question',
  'quizzes.view_quiz',
  'quizzes.add_quiz',
  'quizzes.change_quiz',
] as const;

export const useTags = (params: GetTagsParams = {}) => {
  const { hasCapability, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const {
    tag_type,
    search,
    limit,
    used_by,
    space_tag_id,
    tag_ids,
    knowledge_search,
    used_only,
    include_usage,
    enabled = true,
  } = params;
  const normalizedTagIds =
    tag_ids && tag_ids.length > 0 ? [...tag_ids].sort((a, b) => a - b) : undefined;
  const canQueryTags =
    TAG_VIEW_IMPLYING_CAPS.some((cap) => hasCapability(cap)) ||
    (isAuthenticated && (tag_type === 'SPACE' || used_by === 'knowledge'));

  return useQuery({
    queryKey: queryKeys.tags.list({
      canQueryTags,
      tagType: tag_type,
      search,
      limit,
      usedBy: used_by,
      spaceTagId: space_tag_id,
      tagIds: normalizedTagIds,
      knowledgeSearch: knowledge_search,
      usedOnly: used_only,
      includeUsage: include_usage,
    }),
    queryFn: () => {
      const queryString = buildQueryString({
        tag_type,
        search,
        limit,
        used_by,
        space_tag_id,
        ...(normalizedTagIds && { tag_ids: normalizedTagIds.join(',') }),
        ...(knowledge_search && { knowledge_search }),
        ...(used_only && { used_only: 'true' }),
        ...(include_usage && { include_usage: 'true' }),
      });
      return apiClient.get<Tag[]>(`/tags/${queryString}`);
    },
    staleTime: 2 * 60 * 1000,
    placeholderData: keepPreviousData,
    enabled: enabled && !isAuthLoading && canQueryTags,
  });
};

export const useTagCategories = (options: { enabled?: boolean } = {}) => {
  const { hasCapability, isLoading: isAuthLoading } = useAuth();
  const { enabled = true } = options;
  const canQueryCategories = TAG_VIEW_IMPLYING_CAPS.some((cap) => hasCapability(cap));

  return useQuery({
    queryKey: queryKeys.tags.categories(),
    queryFn: () => apiClient.get<TagCategory[]>('/tags/categories/'),
    staleTime: 2 * 60 * 1000,
    placeholderData: keepPreviousData,
    enabled: enabled && !isAuthLoading && canQueryCategories,
  });
};

export const useCreateTagCategory = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: TagCategoryMutationPayload) =>
      apiClient.post<TagCategory>('/tags/categories/', data),
    onSuccess: () => invalidateAfterTagMutation(queryClient),
  });
};

export const useUpdateTagCategory = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<TagCategoryMutationPayload> }) =>
      apiClient.patch<TagCategory>(`/tags/categories/${id}/`, data),
    onSuccess: () => invalidateAfterTagMutation(queryClient),
  });
};

export const useDeleteTagCategory = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => apiClient.delete(`/tags/categories/${id}/`),
    onSuccess: () => invalidateAfterTagMutation(queryClient),
  });
};

export const useReorderTagCategories = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: ReorderTagCategoriesPayload) =>
      apiClient.post('/tags/categories/reorder/', data),
    onSuccess: () => invalidateAfterTagMutation(queryClient),
  });
};

export const useCreateTag = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: TagMutationPayload) => apiClient.post<Tag>('/tags/', data),
    onSuccess: () => invalidateAfterTagMutation(queryClient),
  });
};

export const useUpdateTag = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<TagMutationPayload> }) =>
      apiClient.patch<Tag>(`/tags/${id}/`, data),
    onSuccess: () => invalidateAfterTagMutation(queryClient),
  });
};

export const useMergeTag = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: MergeTagPayload) => apiClient.post<Tag>('/tags/merge/', data),
    onSuccess: () => invalidateAfterTagMutation(queryClient),
  });
};

export const useDeleteTag = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => apiClient.delete(`/tags/${id}/`),
    onSuccess: () => invalidateAfterTagMutation(queryClient),
  });
};

export const useReorderSpaceTags = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: ReorderSpaceTagsPayload) => apiClient.post('/tags/reorder/', data),
    onSuccess: () => invalidateAfterTagMutation(queryClient),
  });
};

export const useBulkSetTagCategory = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: { tag_ids: number[]; category_id: number | null }) =>
      apiClient.post<{ updated: number }>('/tags/bulk-category/', data),
    onSuccess: () => invalidateAfterTagMutation(queryClient),
  });
};
