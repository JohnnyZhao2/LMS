import { useCallback, useEffect, useMemo, useState, type RefObject } from 'react';
import { toast } from 'sonner';

import { sanitizeStepsHtml } from '@/lib/knowledge-content';
import type { SimpleTag } from '@/types/common';
import type {
  KnowledgeDetail as KnowledgeDetailType,
  KnowledgeWriteRequest,
  RelatedLink,
} from '@/types/knowledge';
import { showApiError } from '@/lib/error-handler';
import {
  useCreateKnowledge,
  useKnowledgeDetail,
  useUpdateKnowledge,
} from '@/features/knowledge/api/knowledge';
import {
  EMPTY_RELATED_LINK,
  getRelatedLinksDraftError,
  hasSameRelatedLinks,
  sanitizeRelatedLinks,
} from '@/features/knowledge/utils/related-links';

type KnowledgeDraft = {
  title?: string;
  summary?: string;
  content?: string;
  externalDocUrl?: string;
  tags?: SimpleTag[];
  spaceTagId?: number | null;
  relatedLinks?: RelatedLink[];
};

const hasSameTagIds = (left: { id: number }[], right: { id: number }[]) =>
  left.length === right.length && left.every((tag, idx) => tag.id === right[idx]?.id);

export interface UseKnowledgeDetailEditorOptions {
  knowledgeId?: number;
  taskKnowledgeId?: number;
  initialTitle?: string;
  initialContent?: string;
  initialExternalDocUrl?: string;
  initialSpaceTagId?: number;
  spaces: SimpleTag[];
  relatedLinksSectionRef: RefObject<HTMLDivElement | null>;
  onClose: () => void;
  onCreated?: (id: number) => void;
}

export function useKnowledgeDetailEditor({
  knowledgeId,
  taskKnowledgeId,
  initialTitle = '',
  initialContent = '',
  initialExternalDocUrl = '',
  initialSpaceTagId,
  spaces,
  relatedLinksSectionRef,
  onClose,
  onCreated,
}: UseKnowledgeDetailEditorOptions) {
  const isCreateMode = typeof knowledgeId !== 'number';
  const { data, isLoading } = useKnowledgeDetail({ knowledgeId, taskKnowledgeId });
  const createKnowledge = useCreateKnowledge();
  const updateKnowledge = useUpdateKnowledge();
  const knowledgeFromQuery = data as KnowledgeDetailType | undefined;

  const [draft, setDraft] = useState<KnowledgeDraft>(() =>
    isCreateMode
      ? { title: initialTitle, content: initialContent, externalDocUrl: initialExternalDocUrl }
      : {},
  );
  const [editingLinks, setEditingLinks] = useState(false);
  const [showTagInput, setShowTagInput] = useState(false);
  const [showSpaceTags, setShowSpaceTags] = useState(false);

  const setDraftField = <K extends keyof KnowledgeDraft>(key: K, value: KnowledgeDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const clearDraftKey = useCallback(
    <K extends keyof KnowledgeDraft>(
      key: K,
      shouldClear?: (current: KnowledgeDraft[K]) => boolean,
    ) => {
      setDraft((prev) => {
        if (!(key in prev) || (shouldClear && !shouldClear(prev[key]))) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    },
    [],
  );

  const validInitialSpaceTagId =
    typeof initialSpaceTagId === 'number' && spaces.some((t) => t.id === initialSpaceTagId)
      ? initialSpaceTagId
      : null;

  const knowledge = useMemo(() => {
    if (!isCreateMode) return knowledgeFromQuery;
    const preferredSpaceId =
      draft.spaceTagId === undefined ? validInitialSpaceTagId : draft.spaceTagId;
    const spaceTag =
      typeof preferredSpaceId === 'number'
        ? spaces.find((t) => t.id === preferredSpaceId)
        : undefined;
    return {
      id: 0,
      title: initialTitle,
      summary: '',
      content: initialContent,
      risk_level: '',
      required_auth: '',
      owner: '',
      external_doc_url: initialExternalDocUrl,
      tags: [],
      related_links: [],
      space_tag: spaceTag ? { id: spaceTag.id, name: spaceTag.name } : null,
      view_count: 0,
      created_at: '',
      updated_at: '',
    } satisfies KnowledgeDetailType;
  }, [
    draft.spaceTagId,
    initialContent,
    initialExternalDocUrl,
    initialTitle,
    isCreateMode,
    knowledgeFromQuery,
    spaces,
    validInitialSpaceTagId,
  ]);

  const activeTitle = draft.title ?? knowledge?.title ?? '';
  const activeSummary = draft.summary ?? knowledge?.summary ?? '';
  const activeContent = draft.content ?? knowledge?.content ?? '';
  const activeExternalDocUrl = draft.externalDocUrl ?? knowledge?.external_doc_url ?? '';
  const activeTags = draft.tags ?? knowledge?.tags ?? [];
  const activeRelatedLinks = draft.relatedLinks ?? knowledge?.related_links ?? [];
  const activeSpaceTagId =
    draft.spaceTagId === undefined
      ? isCreateMode
        ? validInitialSpaceTagId
        : (knowledge?.space_tag?.id ?? null)
      : draft.spaceTagId;

  const hasChanges =
    isCreateMode ||
    Boolean(
      knowledge &&
      ((draft.content !== undefined && draft.content !== knowledge.content) ||
        (draft.title !== undefined && draft.title !== knowledge.title) ||
        (draft.summary !== undefined && draft.summary !== (knowledge.summary ?? '')) ||
        (draft.externalDocUrl !== undefined &&
          draft.externalDocUrl !== knowledge.external_doc_url) ||
        draft.tags !== undefined ||
        draft.spaceTagId !== undefined ||
        draft.relatedLinks !== undefined),
    );

  const isSaving = isCreateMode ? createKnowledge.isPending : updateKnowledge.isPending;

  const commitPatch = useCallback(
    async (payload: KnowledgeWriteRequest, errorMessage: string, onSuccess?: () => void) => {
      if (isCreateMode || !knowledgeId) return null;
      try {
        const updated = await updateKnowledge.mutateAsync({ id: knowledgeId, data: payload });
        onSuccess?.();
        return updated;
      } catch (error) {
        showApiError(error, errorMessage);
        return null;
      }
    },
    [isCreateMode, knowledgeId, updateKnowledge],
  );

  const commitFieldPatch = useCallback(
    <K extends keyof KnowledgeDraft>(
      key: K,
      payload: KnowledgeWriteRequest,
      errorMessage: string,
      shouldClear?: (current: KnowledgeDraft[K]) => boolean,
    ) => commitPatch(payload, errorMessage, () => clearDraftKey(key, shouldClear)),
    [clearDraftKey, commitPatch],
  );

  const commitTextOnBlur = <K extends 'title' | 'summary' | 'externalDocUrl' | 'content'>(
    draftKey: K,
    apiKey: keyof KnowledgeWriteRequest,
    currentSaved: string,
    errorMessage: string,
    normalize: (raw: string) => string = (v) => v.trim(),
  ) => {
    const raw = draft[draftKey];
    if (isCreateMode || !knowledge || raw === undefined) return;
    const nextVal = normalize(raw);
    if (nextVal === currentSaved) {
      clearDraftKey(draftKey);
      return;
    }
    void commitFieldPatch(
      draftKey,
      { [apiKey]: nextVal } as KnowledgeWriteRequest,
      errorMessage,
      (cur) => cur !== undefined && normalize(cur) === nextVal,
    );
  };

  const clearLocalEdits = useCallback(() => {
    setDraft({});
    setEditingLinks(false);
    setShowTagInput(false);
    setShowSpaceTags(false);
  }, []);

  const editScopeKey = `${isCreateMode ? '1' : '0'}:${knowledgeId ?? ''}:${taskKnowledgeId ?? ''}`;
  const [prevEditScopeKey, setPrevEditScopeKey] = useState(editScopeKey);
  if (editScopeKey !== prevEditScopeKey) {
    setPrevEditScopeKey(editScopeKey);
    if (!isCreateMode) {
      setDraft({});
      setEditingLinks(false);
      setShowTagInput(false);
      setShowSpaceTags(false);
    }
  }

  const save = async () => {
    if (isCreateMode) {
      if (createKnowledge.isPending) return true;
      const draftError = getRelatedLinksDraftError(activeRelatedLinks);
      if (draftError) {
        toast.error(draftError);
        return true;
      }
      try {
        const sanitizedLinks = sanitizeRelatedLinks(activeRelatedLinks);
        const result = await createKnowledge.mutateAsync({
          ...(activeTitle.trim() && { title: activeTitle.trim() }),
          ...(activeSummary.trim() && { summary: activeSummary.trim() }),
          ...(typeof activeSpaceTagId === 'number' && { space_tag_id: activeSpaceTagId }),
          content: sanitizeStepsHtml(activeContent),
          ...(activeExternalDocUrl.trim() && { external_doc_url: activeExternalDocUrl.trim() }),
          related_links: sanitizedLinks.length > 0 ? sanitizedLinks : undefined,
          tag_ids: activeTags.map((t) => t.id),
        });
        toast.success('知识创建成功');
        onClose();
        onCreated?.(result.id);
      } catch (error) {
        showApiError(error, '创建失败');
      }
      return true;
    }
    if (!hasChanges || !knowledge) return false;
    const draftError = draft.relatedLinks ? getRelatedLinksDraftError(draft.relatedLinks) : null;
    if (draftError) {
      toast.error(draftError);
      return false;
    }
    const updated = await commitPatch(
      {
        title: draft.title ?? knowledge.title,
        summary: (draft.summary ?? knowledge.summary ?? '').trim(),
        content: sanitizeStepsHtml(draft.content ?? knowledge.content),
        external_doc_url: (draft.externalDocUrl ?? knowledge.external_doc_url ?? '').trim(),
        ...(draft.tags !== undefined && { tag_ids: draft.tags.map((t) => t.id) }),
        ...(draft.spaceTagId !== undefined && { space_tag_id: draft.spaceTagId ?? null }),
        ...(draft.relatedLinks !== undefined && {
          related_links: sanitizeRelatedLinks(draft.relatedLinks),
        }),
      },
      '保存失败',
      clearLocalEdits,
    );
    return Boolean(updated);
  };

  const blurRelatedLinks = useCallback(() => {
    if (draft.relatedLinks === undefined) {
      setEditingLinks(false);
      return;
    }
    const nextLinks = draft.relatedLinks;
    const draftError = getRelatedLinksDraftError(nextLinks);
    if (draftError) {
      toast.error(draftError);
      return;
    }
    setEditingLinks(false);
    if (isCreateMode) return;
    if (!knowledge || hasSameRelatedLinks(nextLinks, knowledge.related_links ?? [])) {
      clearDraftKey('relatedLinks');
      return;
    }
    void commitFieldPatch(
      'relatedLinks',
      { related_links: sanitizeRelatedLinks(nextLinks) },
      '相关链接保存失败',
    );
  }, [clearDraftKey, commitFieldPatch, draft.relatedLinks, isCreateMode, knowledge]);

  useEffect(() => {
    if (!editingLinks) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target && relatedLinksSectionRef.current?.contains(event.target as Node)) return;
      blurRelatedLinks();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [editingLinks, blurRelatedLinks, relatedLinksSectionRef]);

  return {
    isCreateMode,
    isLoading,
    knowledge,
    isSaving,
    hasChanges,
    activeTitle,
    activeSummary,
    activeContent,
    activeExternalDocUrl,
    activeTags,
    activeSpaceTagId,
    activeRelatedLinks,
    editingLinks,
    showTagInput,
    setShowTagInput,
    showSpaceTags,
    setShowSpaceTags,
    setTitle: (v: string) => setDraftField('title', v),
    blurTitle: () =>
      commitTextOnBlur('title', 'title', knowledge?.title ?? '', '标题保存失败', (v) => v),
    setSummary: (v: string) => setDraftField('summary', v),
    blurSummary: () =>
      commitTextOnBlur('summary', 'summary', knowledge?.summary ?? '', '适用场景保存失败'),
    setContent: (v: string) => setDraftField('content', v),
    blurContent: () =>
      commitTextOnBlur(
        'content',
        'content',
        knowledge?.content ?? '',
        '内容保存失败',
        sanitizeStepsHtml,
      ),
    commitExternalDocUrl: (rawUrl: string) => {
      const nextVal = rawUrl.trim();
      const currentSaved = (knowledge?.external_doc_url ?? '').trim();
      if (isCreateMode) {
        setDraftField('externalDocUrl', nextVal);
        return;
      }
      if (!knowledge || nextVal === currentSaved) {
        clearDraftKey('externalDocUrl');
        return;
      }
      setDraftField('externalDocUrl', nextVal);
      void commitFieldPatch(
        'externalDocUrl',
        { external_doc_url: nextVal },
        '文档链接保存失败',
        (cur) => cur !== undefined && cur.trim() === nextVal,
      );
    },
    addTag: (tag: { id: number; name: string; category?: string }) => {
      if (activeTags.some((t) => t.id === tag.id)) return;
      const next = [...activeTags, tag];
      setDraftField('tags', next);
      if (!isCreateMode) {
        void commitFieldPatch('tags', { tag_ids: next.map((t) => t.id) }, '标签保存失败', (cur) =>
          Boolean(cur && hasSameTagIds(cur, next)),
        );
      }
    },
    removeTag: (tagId: number) => {
      const next = activeTags.filter((t) => t.id !== tagId);
      setDraftField('tags', next);
      if (!isCreateMode) {
        void commitFieldPatch('tags', { tag_ids: next.map((t) => t.id) }, '标签保存失败', (cur) =>
          Boolean(cur && hasSameTagIds(cur, next)),
        );
      }
    },
    openRelatedLinksEditor: (appendEmpty = false) => {
      setEditingLinks(true);
      if (appendEmpty)
        setDraftField('relatedLinks', [...activeRelatedLinks, { ...EMPTY_RELATED_LINK }]);
    },
    addRelatedLink: () =>
      setDraftField('relatedLinks', [...activeRelatedLinks, { ...EMPTY_RELATED_LINK }]),
    changeRelatedLink: (index: number, field: keyof RelatedLink, value: string) => {
      setDraftField(
        'relatedLinks',
        activeRelatedLinks.map((item, idx) => (idx === index ? { ...item, [field]: value } : item)),
      );
    },
    blurRelatedLinks,
    removeRelatedLink: (index: number) => {
      const next = activeRelatedLinks.filter((_, idx) => idx !== index);
      setDraftField('relatedLinks', next);
      if (!isCreateMode) {
        void commitFieldPatch(
          'relatedLinks',
          { related_links: sanitizeRelatedLinks(next) },
          '相关链接保存失败',
          (cur) => Boolean(cur && hasSameRelatedLinks(cur, next)),
        );
      }
    },
    selectSpaceTag: async (nextSpaceTagId: number | null) => {
      setShowSpaceTags(false);
      if (activeSpaceTagId === nextSpaceTagId) return;
      if (isCreateMode) {
        setDraftField('spaceTagId', nextSpaceTagId);
        return;
      }
      const updated = await commitFieldPatch(
        'spaceTagId',
        { space_tag_id: nextSpaceTagId },
        '空间更新失败',
      );
      if (updated) toast.success('空间已更新');
    },
    save,
    cancelEdit: clearLocalEdits,
    cancelOrClose: () => (isCreateMode ? onClose() : clearLocalEdits()),
  };
}

export type KnowledgeDetailEditor = ReturnType<typeof useKnowledgeDetailEditor>;
