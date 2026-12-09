import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { invalidateAfterTagMutation } from '@/lib/cache-invalidation';
import { apiClient } from '@/lib/api-client';
import { buildQueryString } from '@/lib/api-utils';
import { queryKeys } from '@/lib/query-keys';
import { useAuth } from '@/lib/auth';
import type { Tag, TagType } from '@/types/common';

interface GetTagsParams {
  tag_type?: TagType;
  search?: string;
  limit?: number;
  used_by?: 'knowledge' | 'question';
  space_tag_id?: number;
  tag_ids?: number[];
  knowledge_search?: string;
  used_only?: boolean;
  enabled?: boolean;
}

interface TagMutationPayload {
  name: string;
  tag_type: TagType;
  color?: string;
  sort_order?: number;
}

interface MergeTagPayload {
  source_tag_ids: number[];
  merged_name: string;
}

interface ReorderSpaceTagsPayload {
  ordered_tag_ids: number[];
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
      });
      return apiClient.get<Tag[]>(`/tags/${queryString}`);
    },
    staleTime: 2 * 60 * 1000,
    placeholderData: keepPreviousData,
    enabled: enabled && !isAuthLoading && canQueryTags,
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
