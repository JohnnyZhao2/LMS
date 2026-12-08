import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Circle, Hash, Inbox, Tag, Trash2, X } from 'lucide-react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';

import { useTags } from '@/api/tags';
import { SelectionIndicator } from '@/components/common/selection-indicator';
import { getTagCategoryIcon } from '@/components/tags/tag-category-meta';
import { TagInput } from '@/components/tags/tag-input';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollContainer } from '@/components/ui/scroll-container';
import { SearchInput } from '@/components/ui/search-input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Spinner } from '@/components/ui/spinner';
import { ROUTES } from '@/config/routes';
import {
  useBulkDeleteKnowledge,
  useBulkUpdateKnowledge,
  useCreateKnowledge,
  useDeleteKnowledge,
  useIncrementViewCount,
  useInfiniteKnowledgeList,
  usePinnedKnowledgeList,
  useUpdateKnowledge,
  type KnowledgeOrdering,
} from '@/features/knowledge/api/knowledge';
import { AddKnowledgeCard } from '@/features/knowledge/components/cards/knowledge-add-card';
import { KnowledgeCardMymind } from '@/features/knowledge/components/cards/knowledge-card';
import {
  KnowledgeCardContextMenu,
  KnowledgePinnedBar,
  type KnowledgeContextMenuState,
} from '@/features/knowledge/components/knowledge-pinned-bar';
import { KnowledgeImportDialog } from '@/features/knowledge/components/knowledge-import-dialog';
import {
  KnowledgeDetailModal,
  type KnowledgeLearning,
} from '@/features/knowledge/components/modals/knowledge-detail-modal';
import { SpacePickerList } from '@/features/knowledge/components/shared/space-picker-list';
import { useWorkbench } from '@/hooks/use-workbench';
import { useAuth } from '@/lib/auth';
import { queryKeys } from '@/lib/query-keys';
import { cn } from '@/lib/utils';
import type { Tag as TagType } from '@/types/common';
import type { KnowledgeListItem } from '@/types/knowledge';
import { showApiError } from '@/lib/error-handler';

type CreateModalDraft = {
  initialTitle?: string;
  initialContent?: string;
  initialExternalDocUrl?: string;
  initialSpaceTagId?: number;
};
type DeleteConfirmState = { kind: 'single'; id: number } | { kind: 'bulk' } | null;

const MASONRY_MIN_COL_WIDTH = 280;
const MASONRY_COL_GAP = 25;
const MASONRY_ROW_GAP = 22;
const SPACE_PILL_HOVER_SHADOW = '0 6px 18px rgba(15,23,42,0.10), 0 1px 4px rgba(15,23,42,0.06)';
const SPACE_PILL_BTN_CLASS =
  'inline-flex h-8 max-w-full shrink-0 cursor-pointer items-center gap-2 rounded-[7px] border border-black/[0.05] bg-white px-2.5 text-[12.5px] font-medium shadow-[0_1px_3px_rgba(15,23,42,0.04)] outline-none transition-all duration-150 hover:border-black/[0.1] hover:shadow-[0_4px_12px_rgba(15,23,42,0.08)]';
const BULK_ACTION_BTN_CLASS =
  'inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap text-[13px] font-medium text-foreground transition-colors hover:text-primary disabled:opacity-50';
const CAT_RANK_KEYS = ['系统', '类别', '分类', '平台', '对象'];

function groupTagsByCategory(list: TagType[]): Array<[string, TagType[]]> {
  const map = new Map<string, TagType[]>();
  for (const tag of list) {
    const cat = (tag.category || '').trim() || '其他';
    const bucket = map.get(cat);
    if (bucket) bucket.push(tag);
    else map.set(cat, [tag]);
  }
  const rank = (c: string) => {
    if (!c || c === '其他') return 5;
    const idx = CAT_RANK_KEYS.findIndex((k) => c.includes(k));
    return idx >= 0 ? (idx > 1 ? idx - 1 : idx) : 4;
  };
  return Array.from(map.entries()).sort(
    ([a], [b]) => rank(a) - rank(b) || a.localeCompare(b, 'zh-Hans-CN'),
  );
}

function estimateMasonryCardHeight(item: KnowledgeListItem): number {
  const titleLen = (item.title || '').length;
  const previewLen = (item.content_preview || '').replace(/<[^>]+>/g, '').length;
  return (
    52 +
    (titleLen ? Math.ceil(titleLen / 16) * 23 + 10 : 0) +
    Math.min(10, Math.ceil(previewLen / 20)) * 25
  );
}

export const KnowledgeCenter: React.FC<{ learning?: KnowledgeLearning }> = ({ learning }) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const workbench = useWorkbench();
  const location = useLocation();
  const { id: routeKnowledgeId } = useParams<{ id?: string }>();
  const { hasCapability } = useAuth();

  const canCreateKnowledge = hasCapability('knowledge.add_knowledge');
  const canUpdateKnowledge = hasCapability('knowledge.change_knowledge');
  const canDeleteKnowledge = hasCapability('knowledge.delete_knowledge');
  const canBulkOperate = canUpdateKnowledge || canDeleteKnowledge;
  const isManagementView =
    workbench === 'manage' && (canCreateKnowledge || canUpdateKnowledge || canDeleteKnowledge);
  const usePageScroll = workbench === 'learn';

  const incrementViewCount = useIncrementViewCount();
  const deleteKnowledge = useDeleteKnowledge();
  const createKnowledge = useCreateKnowledge();
  const updateKnowledge = useUpdateKnowledge();
  const bulkUpdateKnowledge = useBulkUpdateKnowledge();
  const bulkDeleteKnowledge = useBulkDeleteKnowledge();

  const [deleteConfirm, setDeleteConfirm] = React.useState<DeleteConfirmState>(null);
  const [createDraft, setCreateDraft] = React.useState<CreateModalDraft | null>(null);
  const [focusDetailId, setFocusDetailId] = React.useState<number | null>(null);
  const [overrideDetailId, setOverrideDetailId] = React.useState<number | null>(null);
  const [draggingCard, setDraggingCard] = React.useState<KnowledgeListItem | null>(null);
  const [contextMenu, setContextMenu] = React.useState<KnowledgeContextMenuState | null>(null);

  const [search, setSearch] = React.useState('');
  const [searchValue, setSearchValue] = React.useState('');
  const [ordering, setOrdering] = React.useState<KnowledgeOrdering>('-updated_at');
  const [selectedSpaceTagId, setSelectedSpaceTagId] = React.useState<number | undefined>(undefined);
  const [selectedTagIds, setSelectedTagIds] = React.useState<number[]>([]);
  const [selectedIds, setSelectedIds] = React.useState<number[]>([]);
  const [isTagPopoverOpen, setIsTagPopoverOpen] = React.useState(false);
  const [isSpacePopoverOpen, setIsSpacePopoverOpen] = React.useState(false);
  const [columnCount, setColumnCount] = React.useState(1);
  const [stickyMetrics, setStickyMetrics] = React.useState<{
    headerHeight: number;
    asideHeight: number;
  } | null>(null);
  const [prevShouldOpenCreate, setPrevShouldOpenCreate] = React.useState(false);

  const masonryRef = React.useRef<HTMLDivElement | null>(null);
  const stickyHeaderRef = React.useRef<HTMLDivElement | null>(null);

  const searchParams = new URLSearchParams(location.search);
  const routeKnowledgeIdNumber =
    routeKnowledgeId && Number.isFinite(Number(routeKnowledgeId)) ? Number(routeKnowledgeId) : null;
  const parsedHashId = Number(location.hash.replace(/^#/, '').trim());
  const hashKnowledgeId = Number.isInteger(parsedHashId) && parsedHashId > 0 ? parsedHashId : null;
  const taskId = Number(searchParams.get('task') || 0);
  const taskKnowledgeId = Number(searchParams.get('taskKnowledgeId') || 0);
  const fromDashboard = searchParams.get('from') === 'dashboard';
  const shouldOpenCreateFromQuery = searchParams.get('create') === '1';
  const triggerCreateFromQuery = shouldOpenCreateFromQuery && canCreateKnowledge;

  if (triggerCreateFromQuery !== prevShouldOpenCreate) {
    setPrevShouldOpenCreate(triggerCreateFromQuery);
    if (triggerCreateFromQuery) {
      setCreateDraft({ initialSpaceTagId: selectedSpaceTagId });
    }
  }

  React.useEffect(() => {
    if (!triggerCreateFromQuery) return;
    const nextParams = new URLSearchParams(location.search);
    nextParams.delete('create');
    const nextSearch = nextParams.toString();
    navigate(
      {
        pathname: location.pathname,
        search: nextSearch ? `?${nextSearch}` : '',
        hash: location.hash,
      },
      { replace: true },
    );
  }, [location.hash, location.pathname, location.search, navigate, triggerCreateFromQuery]);

  const activeDetailId = createDraft
    ? null
    : (overrideDetailId ?? routeKnowledgeIdNumber ?? hashKnowledgeId);
  const activeCreateDraft: CreateModalDraft | null = createDraft;

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchValue.trim());
      setSelectedIds([]);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchValue]);

  const { data: spaceTags = [] } = useTags({ tag_type: 'SPACE' });
  const { data: knowledgeTags = [] } = useTags({
    tag_type: 'TAG',
    applicable_to: 'knowledge',
    space_tag_id: selectedSpaceTagId,
    tag_ids: selectedTagIds.length > 0 ? selectedTagIds : undefined,
    knowledge_search: search || undefined,
    used_only: true,
  });
  const { data: pinnedItems = [] } = usePinnedKnowledgeList();
  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useInfiniteKnowledgeList({
      search: search || undefined,
      space_tag_id: selectedSpaceTagId,
      tag_ids: selectedTagIds.length > 0 ? selectedTagIds : undefined,
      ordering,
      pageSize: 24,
    });

  const knowledgeItems = React.useMemo(
    () => (data?.pages ?? []).flatMap((p) => p.results),
    [data?.pages],
  );
  const allLoadedKnowledgeIds = React.useMemo(
    () => knowledgeItems.map((i) => i.id),
    [knowledgeItems],
  );
  const selectedIdSet = React.useMemo(() => new Set(selectedIds), [selectedIds]);
  const pinnedIdSet = React.useMemo(() => new Set(pinnedItems.map((i) => i.id)), [pinnedItems]);

  const selectedSpaceTag = spaceTags.find((t) => t.id === selectedSpaceTagId);
  const activeSpaceColor = selectedSpaceTag?.color || 'var(--theme-primary)';
  const selectedSpaceColor = React.useMemo(
    () => spaceTags.find((t) => t.id === selectedSpaceTagId)?.color || 'var(--theme-primary)',
    [spaceTags, selectedSpaceTagId],
  );
  const selectedTagSet = React.useMemo(() => new Set(selectedTagIds), [selectedTagIds]);
  const selectedTags = React.useMemo(() => {
    if (selectedTagIds.length === 0) return [];
    const byId = new Map(knowledgeTags.map((t) => [t.id, t]));
    return selectedTagIds.map((id) => byId.get(id)).filter((t): t is TagType => Boolean(t));
  }, [knowledgeTags, selectedTagIds]);
  const tagGroups = React.useMemo(
    () =>
      knowledgeTags.some((t) => Boolean(t.category?.trim()))
        ? groupTagsByCategory(knowledgeTags)
        : null,
    [knowledgeTags],
  );
  const totalCount = data?.pages?.[0]?.count ?? 0;
  const hasKnowledgeResults = knowledgeItems.length > 0;
  const hasSelection = isManagementView && canBulkOperate && selectedIds.length > 0;
  const showAddCard = isManagementView && canCreateKnowledge;
  const shouldShowKnowledgeGrid = showAddCard || hasKnowledgeResults;
  const allLoadedSelected =
    allLoadedKnowledgeIds.length > 0 && allLoadedKnowledgeIds.every((id) => selectedIdSet.has(id));

  const handleSelectSpace = (spaceId: number | undefined) => {
    if (selectedSpaceTagId === spaceId) return;
    setSelectedSpaceTagId(spaceId);
    setSelectedTagIds([]);
    setSelectedIds([]);
  };

  const handleToggleTag = (tagId: number) => {
    setSelectedTagIds((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId],
    );
    setSelectedIds([]);
  };

  React.useLayoutEffect(() => {
    if (!usePageScroll) {
      return;
    }
    const headerEl = stickyHeaderRef.current;
    if (!headerEl) return;
    const scrollEl = headerEl.closest<HTMLElement>('[data-layout-scroll-container]');
    const sync = () => {
      const headerHeight = Math.ceil(headerEl.getBoundingClientRect().height);
      const viewportHeight = scrollEl ? scrollEl.clientHeight : window.innerHeight;
      const asideHeight = Math.max(240, viewportHeight - headerHeight);
      setStickyMetrics((prev) =>
        prev && prev.headerHeight === headerHeight && prev.asideHeight === asideHeight
          ? prev
          : { headerHeight, asideHeight },
      );
    };
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(headerEl);
    if (scrollEl) observer.observe(scrollEl);
    return () => observer.disconnect();
  }, [usePageScroll]);

  React.useLayoutEffect(() => {
    const el = masonryRef.current;
    if (!el) return;
    const sync = () => {
      if (el.clientWidth <= 0) return;
      const next = Math.max(
        1,
        Math.floor((el.clientWidth + MASONRY_COL_GAP) / (MASONRY_MIN_COL_WIDTH + MASONRY_COL_GAP)),
      );
      setColumnCount((prev) => (prev === next ? prev : next));
    };
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldShowKnowledgeGrid, isLoading]);

  React.useEffect(() => {
    if (!hasSelection) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setSelectedIds([]);
      setIsTagPopoverOpen(false);
      setIsSpacePopoverOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasSelection]);

  const masonryColumns = React.useMemo(() => {
    type MasonryEntry = { kind: 'add' } | { kind: 'card'; item: KnowledgeListItem; index: number };
    const cols = Math.max(1, columnCount);
    const buckets: MasonryEntry[][] = Array.from({ length: cols }, () => []);
    const heights = new Array<number>(cols).fill(0);
    if (showAddCard) {
      buckets[0].push({ kind: 'add' });
      heights[0] += 210 + MASONRY_ROW_GAP;
    }
    knowledgeItems.forEach((item, index) => {
      let col = 0;
      for (let c = 1; c < cols; c += 1) if (heights[c] < heights[col]) col = c;
      buckets[col].push({ kind: 'card', item, index });
      heights[col] += estimateMasonryCardHeight(item) + MASONRY_ROW_GAP;
    });
    return buckets;
  }, [columnCount, knowledgeItems, showAddCard]);

  const syncDetailHash = React.useCallback(
    (knowledgeId: number | null) => {
      const nextHash = knowledgeId ? `#${knowledgeId}` : '';
      if (location.hash !== nextHash)
        navigate(
          { pathname: location.pathname, search: location.search, hash: nextHash },
          { replace: true },
        );
    },
    [navigate, location.pathname, location.search, location.hash],
  );

  const handleOpenKnowledge = React.useCallback(
    (id: number, startInFocus = false) => {
      if (!isManagementView) incrementViewCount.mutate(id);
      setOverrideDetailId(null);
      setFocusDetailId(startInFocus ? id : null);
      syncDetailHash(id);
    },
    [incrementViewCount, isManagementView, syncDetailHash],
  );

  const dismissDetailModal = React.useCallback(() => {
    setOverrideDetailId(null);
    setFocusDetailId(null);
    if (routeKnowledgeIdNumber) {
      navigate(
        fromDashboard
          ? ROUTES.DASHBOARD
          : taskId > 0
            ? `${ROUTES.TASKS}/${taskId}`
            : ROUTES.KNOWLEDGE,
      );
      return;
    }
    syncDetailHash(null);
  }, [fromDashboard, navigate, routeKnowledgeIdNumber, syncDetailHash, taskId]);

  const handleQuickSave = React.useCallback(
    async (payload: { title: string; externalDocUrl: string; content: string }) => {
      if (!payload.externalDocUrl.trim() && !payload.content.trim() && !payload.title.trim())
        return;
      try {
        await createKnowledge.mutateAsync({
          content: payload.content,
          ...(payload.externalDocUrl.trim() && { external_doc_url: payload.externalDocUrl.trim() }),
          ...(payload.title && { title: payload.title }),
          ...(selectedSpaceTagId !== undefined && { space_tag_id: selectedSpaceTagId }),
        });
        toast.success('知识创建成功');
      } catch (error) {
        showApiError(error, '创建失败');
        throw error;
      }
    },
    [createKnowledge, selectedSpaceTagId],
  );

  const handleSetPinned = React.useCallback(
    async (item: KnowledgeListItem, isPinned: boolean) => {
      const key = queryKeys.knowledge.pinnedList();
      const prev = queryClient.getQueryData<KnowledgeListItem[]>(key);
      queryClient.setQueryData<KnowledgeListItem[]>(key, (old = []) =>
        isPinned
          ? [{ ...item, is_pinned: true }, ...old.filter((i) => i.id !== item.id)]
          : old.filter((i) => i.id !== item.id),
      );
      try {
        await updateKnowledge.mutateAsync({ id: item.id, data: { is_pinned: isPinned } });
        toast.success(isPinned ? '已置顶' : '已取消置顶');
      } catch (error) {
        queryClient.setQueryData(key, prev);
        showApiError(error, isPinned ? '置顶失败' : '取消置顶失败');
      }
    },
    [queryClient, updateKnowledge],
  );

  const handleContextMenuCard = React.useCallback(
    (event: React.MouseEvent, item: KnowledgeListItem) => {
      if (!isManagementView || (!canUpdateKnowledge && !canDeleteKnowledge)) return;
      event.preventDefault();
      setContextMenu({
        item: { ...item, is_pinned: pinnedIdSet.has(item.id) || Boolean(item.is_pinned) },
        x: event.clientX,
        y: event.clientY,
      });
    },
    [canDeleteKnowledge, canUpdateKnowledge, isManagementView, pinnedIdSet],
  );

  const toggleSelectCard = React.useCallback((id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }, []);

  const handleBulkSpaceAssign = async (spaceId: number | null) => {
    if (selectedIds.length === 0 || bulkUpdateKnowledge.isPending) return;
    const res = await bulkUpdateKnowledge.mutateAsync({
      ids: selectedIds,
      update_space: true,
      space_tag_id: spaceId,
    });
    toast.success(`已更新 ${res.updated} 篇知识的空间`);
    setIsSpacePopoverOpen(false);
    setSelectedIds([]);
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirm) return;
    try {
      if (deleteConfirm.kind === 'single') {
        await deleteKnowledge.mutateAsync(deleteConfirm.id);
        toast.success('删除成功');
      } else {
        const res = await bulkDeleteKnowledge.mutateAsync({ ids: selectedIds });
        toast.success(`已删除 ${res.deleted} 篇知识`);
        setSelectedIds([]);
      }
      setDeleteConfirm(null);
    } catch (error) {
      showApiError(error, deleteConfirm.kind === 'single' ? '删除失败' : '批量删除失败');
    }
  };

  const activeStickyMetrics = usePageScroll ? stickyMetrics : null;

  return (
    <div
      className={cn(
        '-mt-4 flex flex-1 flex-col',
        !usePageScroll && '-mx-6 min-h-0 overflow-hidden md:-mx-8',
      )}
      style={{
        fontFamily: "'DM Sans', 'PingFang SC', 'Noto Sans SC', sans-serif",
        ...(activeStickyMetrics
          ? ({
              '--kc-sticky-top': `${activeStickyMetrics.headerHeight}px`,
              '--kc-aside-height': `${activeStickyMetrics.asideHeight}px`,
            } as React.CSSProperties)
          : {}),
      }}
    >
      <div
        ref={stickyHeaderRef}
        className={cn(
          'z-20 shrink-0 space-y-2.5 border-b border-black/[0.05] bg-[#F6F8FC] py-2.5',
          usePageScroll ? 'sticky top-0 -mx-3 px-3' : 'relative px-6 md:px-7',
        )}
      >
        <div className="flex min-h-[42px] w-full items-center">
          {hasSelection ? (
            <div className="grid h-[42px] w-full grid-cols-[1fr_auto_1fr] items-center gap-4 rounded-[6px] bg-white px-5 shadow-[0_6px_24px_rgba(15,23,42,0.08)]">
              <div className="flex items-center gap-3 justify-self-start text-[13px] leading-none text-foreground">
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  已选中{' '}
                  <strong className="font-semibold text-primary">
                    {selectedIds.length} 篇知识
                  </strong>
                </span>
                <Button
                  type="button"
                  variant="link"
                  size="none"
                  onClick={() => setSelectedIds(allLoadedSelected ? [] : allLoadedKnowledgeIds)}
                  className="inline-flex cursor-pointer items-center whitespace-nowrap text-[13px] leading-none font-medium text-text-muted transition-colors hover:text-primary"
                >
                  {allLoadedSelected ? '取消全选' : '全选'}
                </Button>
              </div>

              <div className="flex items-center gap-6 justify-self-center">
                {canUpdateKnowledge && (
                  <>
                    <Popover open={isTagPopoverOpen} onOpenChange={setIsTagPopoverOpen}>
                      <PopoverTrigger asChild>
                        <Button
                          type="button"
                          variant="link"
                          size="none"
                          disabled={bulkUpdateKnowledge.isPending}
                          className={BULK_ACTION_BTN_CLASS}
                        >
                          <Hash className="h-4 w-4 text-foreground/75" strokeWidth={1.8} />
                          <span>添加标签</span>
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent
                        align="center"
                        sideOffset={12}
                        className="w-72 rounded-[6px] bg-[#f4f6f9] p-3 pb-0 shadow-[0_12px_32px_rgba(15,23,42,0.14)]"
                      >
                        <TagInput
                          applicableTo="knowledge"
                          selectedTags={[]}
                          hideChips
                          onAdd={async (tag) => {
                            if (selectedIds.length === 0 || bulkUpdateKnowledge.isPending) return;
                            try {
                              const res = await bulkUpdateKnowledge.mutateAsync({
                                ids: selectedIds,
                                add_tag_ids: [tag.id],
                              });
                              toast.success(`已为 ${res.updated} 篇知识添加标签`);
                              setIsTagPopoverOpen(false);
                              setSelectedIds([]);
                            } catch (error) {
                              showApiError(error, '批量添加标签失败');
                            }
                          }}
                          onRemove={() => {}}
                        />
                      </PopoverContent>
                    </Popover>

                    <Popover open={isSpacePopoverOpen} onOpenChange={setIsSpacePopoverOpen}>
                      <PopoverTrigger asChild>
                        <Button
                          type="button"
                          variant="link"
                          size="none"
                          disabled={bulkUpdateKnowledge.isPending}
                          className={BULK_ACTION_BTN_CLASS}
                        >
                          <Circle className="h-4 w-4 text-foreground/75" strokeWidth={1.8} />
                          <span>移至空间</span>
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent
                        align="center"
                        sideOffset={12}
                        className="w-56 overflow-hidden rounded-[6px] border-0 p-0 shadow-[0_8px_28px_rgba(0,0,0,0.13)]"
                      >
                        <SpacePickerList
                          spaces={spaceTags}
                          showUnassign
                          disabled={bulkUpdateKnowledge.isPending}
                          onSelect={async (spaceId) => {
                            try {
                              await handleBulkSpaceAssign(spaceId);
                            } catch (error) {
                              showApiError(error, '批量移动空间失败');
                            }
                          }}
                        />
                      </PopoverContent>
                    </Popover>
                  </>
                )}

                {canDeleteKnowledge && (
                  <Button
                    type="button"
                    variant="link"
                    size="none"
                    disabled={bulkDeleteKnowledge.isPending}
                    onClick={() => setDeleteConfirm({ kind: 'bulk' })}
                    className={cn(BULK_ACTION_BTN_CLASS, 'gap-2 hover:text-destructive')}
                  >
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-destructive text-white">
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
                    </span>
                    <span>删除知识</span>
                  </Button>
                )}
              </div>

              <Button
                type="button"
                variant="link"
                size="none"
                onClick={() => setSelectedIds([])}
                className="inline-flex cursor-pointer items-center justify-self-end whitespace-nowrap text-[13px] leading-none font-medium tracking-wider text-text-muted transition-colors hover:text-foreground"
              >
                取消
              </Button>
            </div>
          ) : (
            <div className="flex w-full items-center gap-4">
              <SearchInput
                className="flex-1"
                value={searchValue}
                onChange={setSearchValue}
                onClear={() => {
                  setSearchValue('');
                  setSearch('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setSearch(searchValue.trim());
                }}
                placeholder="搜索知识标题、业务编号、故障现象、执行步骤或标签…"
                inputClassName="h-[40px] rounded-[10px] border-black/[0.08] bg-white text-[14px] shadow-[0_2px_10px_rgba(15,23,42,0.04)] placeholder:text-[#9aa3b2] focus-visible:border-primary/45 focus-visible:ring-0 focus-visible:shadow-[0_4px_18px_rgba(15,23,42,0.08)]"
              />
              <div className="flex shrink-0 items-center gap-3 text-[12px] text-text-muted">
                {isManagementView && canBulkOperate && (
                  <span className="hidden text-text-muted/55 xl:inline">Shift + 点击多选</span>
                )}
                <span className="font-medium whitespace-nowrap">
                  共 <span className="font-semibold text-foreground">{totalCount}</span> 篇
                </span>
                {isManagementView && canCreateKnowledge && <KnowledgeImportDialog />}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: undefined as number | undefined, name: '全部', color: 'var(--theme-primary)' },
              ...spaceTags.map((t) => ({
                id: t.id,
                name: t.name,
                color: t.color || 'var(--theme-primary)',
              })),
            ].map((space) => {
              const isSelected = selectedSpaceTagId === space.id;
              return (
                <button
                  key={space.id ?? 'all'}
                  type="button"
                  onClick={() => handleSelectSpace(space.id)}
                  className={SPACE_PILL_BTN_CLASS}
                  style={isSelected ? { boxShadow: SPACE_PILL_HOVER_SHADOW } : undefined}
                >
                  <SelectionIndicator
                    color={space.color}
                    selected={isSelected}
                    size={14}
                    className="transition-all"
                  />
                  <span className="truncate text-gray-900">{space.name}</span>
                </button>
              );
            })}
          </div>
          <SegmentedControl
            size="sm"
            className="[&>div]:rounded-[7px] [&_button]:rounded-[5px] [&_button]:px-2.5 [&_button]:font-medium"
            value={ordering.replace(/^-/, '')}
            onChange={(field) =>
              setOrdering((prev) =>
                prev === `-${field}`
                  ? (field as KnowledgeOrdering)
                  : (`-${field}` as KnowledgeOrdering),
              )
            }
            options={(
              [
                ['updated_at', '时间'],
                ['view_count', '阅读量'],
              ] as const
            ).map(([field, label]) => ({
              label,
              value: field,
              suffix: (
                <svg className="h-3 w-2.5 shrink-0" viewBox="0 0 10 12" aria-hidden="true">
                  <path
                    d="M5 1L8.8 5H1.2L5 1Z"
                    className={ordering === field ? 'fill-foreground' : 'fill-current opacity-20'}
                  />
                  <path
                    d="M5 11L1.2 7H8.8L5 11Z"
                    className={
                      ordering === `-${field}` ? 'fill-foreground' : 'fill-current opacity-20'
                    }
                  />
                </svg>
              ),
            }))}
          />
        </div>
      </div>

      <div
        className={cn(
          'flex flex-1 flex-col md:flex-row',
          usePageScroll ? 'md:items-start' : 'min-h-0 overflow-hidden',
        )}
      >
        {knowledgeTags.length > 0 && (
          <ScrollContainer
            as="aside"
            scrollbar="hidden"
            className={cn(
              'shrink-0 space-y-4 border-b border-black/[0.05] py-5 md:sticky md:border-r md:border-b-0 md:pr-5',
              usePageScroll
                ? 'overflow-y-auto md:top-[var(--kc-sticky-top,0px)] md:max-h-[var(--kc-aside-height,none)] md:w-[252px] xl:w-[282px]'
                : 'max-h-44 overflow-y-auto px-6 md:top-0 md:max-h-full md:w-[280px] md:pl-7 xl:w-[310px]',
            )}
          >
            {(tagGroups ?? [['', knowledgeTags] as [string, TagType[]]]).map(
              ([category, groupTags]) => {
                const groupSelectedIds = groupTags
                  .filter((t) => selectedTagSet.has(t.id))
                  .map((t) => t.id);
                const GroupIcon = getTagCategoryIcon(category) ?? Tag;
                return (
                  <div key={category || '__flat__'} className="space-y-1.5">
                    {(category || groupSelectedIds.length > 0) && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-text-muted">
                          <GroupIcon className="h-3 w-3 shrink-0 opacity-75" strokeWidth={1.8} />
                          {category || '标签'}
                        </span>
                        {groupSelectedIds.length > 0 && (
                          <Button
                            type="button"
                            variant="link"
                            size="none"
                            onClick={() => {
                              const removeSet = new Set(groupSelectedIds);
                              setSelectedTagIds((prev) => prev.filter((id) => !removeSet.has(id)));
                              setSelectedIds([]);
                            }}
                            className="cursor-pointer border-0 bg-transparent p-0 text-[11px] font-normal text-text-muted/75 transition-colors hover:text-foreground"
                          >
                            清除
                          </Button>
                        )}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-1.5">
                      {groupTags.map((tag) => {
                        const active = selectedTagSet.has(tag.id);
                        const disabled = !active && tag.knowledge_count === 0;
                        return (
                          <button
                            key={tag.id}
                            type="button"
                            disabled={disabled}
                            onClick={() => handleToggleTag(tag.id)}
                            className={cn(
                              'inline-flex h-7 max-w-full items-center gap-1 rounded-[6px] px-2.5 text-[12px] font-medium whitespace-nowrap transition-colors duration-150',
                              active
                                ? 'cursor-pointer bg-white font-semibold text-foreground shadow-[0_1px_4px_rgba(15,23,42,0.08)]'
                                : disabled
                                  ? 'cursor-not-allowed bg-black/[0.015] text-text-muted/35'
                                  : 'cursor-pointer bg-black/[0.025] text-text-muted hover:bg-black/[0.055] hover:text-gray-900',
                            )}
                          >
                            <span className="truncate">{tag.name}</span>
                            {typeof tag.knowledge_count === 'number' && (
                              <span
                                style={active ? { color: activeSpaceColor } : undefined}
                                className={
                                  active
                                    ? 'shrink-0 text-[11px] font-semibold tabular-nums'
                                    : 'shrink-0 text-[11px] font-normal tabular-nums opacity-55'
                                }
                              >
                                {tag.knowledge_count}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              },
            )}
          </ScrollContainer>
        )}

        <ScrollContainer
          className={cn(
            'min-w-0 flex-1 space-y-5 pt-5 pb-10',
            usePageScroll
              ? cn(
                  'md:pl-7',
                  knowledgeTags.length > 0 && 'md:-ml-px md:border-l md:border-black/[0.05]',
                )
              : 'min-h-0 overflow-y-auto px-6 md:px-7',
          )}
        >
          <KnowledgePinnedBar
            items={pinnedItems}
            canManage={isManagementView && canUpdateKnowledge}
            draggingItem={draggingCard}
            onOpen={(id) => handleOpenKnowledge(id)}
            onPin={(item) => void handleSetPinned(item, true)}
            onUnpin={(item) => void handleSetPinned(item, false)}
            onContextMenuCard={handleContextMenuCard}
          />

          {selectedTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[12px] text-text-muted">已选</span>
              {selectedTags.map((tag) => (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => handleToggleTag(tag.id)}
                  className="group/chip inline-flex cursor-pointer items-center gap-1 rounded-[6px] border border-black/[0.08] bg-white px-2.5 py-1 text-[12px] font-medium text-foreground shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-black/[0.16]"
                >
                  <span>{tag.name}</span>
                  <X
                    className="h-3 w-3 opacity-75 transition-opacity group-hover/chip:opacity-100"
                    style={{ color: selectedSpaceColor }}
                  />
                </button>
              ))}
              {selectedTags.length > 1 && (
                <Button
                  type="button"
                  variant="link"
                  size="none"
                  onClick={() => {
                    setSelectedTagIds([]);
                    setSelectedIds([]);
                  }}
                  className="ml-1 cursor-pointer border-0 bg-transparent px-1.5 py-1 text-[12px] font-normal text-text-muted transition-colors hover:text-foreground"
                >
                  清空
                </Button>
              )}
            </div>
          )}

          <div>
            {isLoading ? (
              <div className="flex items-center justify-center py-20">
                <Spinner size="lg" />
              </div>
            ) : shouldShowKnowledgeGrid ? (
              <>
                <div ref={masonryRef} className="flex items-start" style={{ gap: MASONRY_COL_GAP }}>
                  {masonryColumns.map((colItems, colIdx) => (
                    <div
                      key={`masonry-col-${colIdx}`}
                      className="flex min-w-0 flex-1 flex-col"
                      style={{ gap: MASONRY_ROW_GAP }}
                    >
                      {colItems.map((entry) =>
                        entry.kind === 'add' ? (
                          <div
                            key="add-knowledge-card"
                            className={cn(
                              'min-w-0 transition-opacity duration-200',
                              hasSelection && 'pointer-events-none opacity-45',
                            )}
                          >
                            <AddKnowledgeCard
                              onSave={handleQuickSave}
                              onExpand={(p) =>
                                setCreateDraft({
                                  initialTitle: p.title,
                                  initialContent: p.content,
                                  initialExternalDocUrl: p.externalDocUrl,
                                  initialSpaceTagId: selectedSpaceTagId,
                                })
                              }
                              isSaving={createKnowledge.isPending}
                            />
                          </div>
                        ) : (
                          <div key={entry.item.id} className="min-w-0">
                            <KnowledgeCardMymind
                              item={entry.item}
                              onClick={(id) => handleOpenKnowledge(id)}
                              onFocusOpen={(id) => handleOpenKnowledge(id, true)}
                              index={entry.index}
                              canSelect={isManagementView && canBulkOperate}
                              selectionActive={hasSelection}
                              selected={selectedIdSet.has(entry.item.id)}
                              onToggleSelect={toggleSelectCard}
                              canDrag={isManagementView && canUpdateKnowledge && !hasSelection}
                              onDragStartCard={setDraggingCard}
                              onDragEndCard={() => setDraggingCard(null)}
                              onContextMenuCard={handleContextMenuCard}
                            />
                          </div>
                        ),
                      )}
                    </div>
                  ))}
                </div>

                {hasKnowledgeResults && (
                  <div className="flex flex-col items-center gap-3 pt-8">
                    {hasNextPage ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="none"
                        onClick={() => void fetchNextPage()}
                        disabled={isFetchingNextPage}
                        className="rounded-full border border-foreground/15 bg-white px-6 py-2.5 text-sm font-medium text-foreground/70 shadow-none transition-colors hover:border-foreground/15 hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isFetchingNextPage ? '加载中…' : '加载更多'}
                      </Button>
                    ) : (
                      <span className="text-xs text-foreground/35">已加载全部内容</span>
                    )}
                  </div>
                )}
              </>
            ) : (
              <EmptyState
                icon={Inbox}
                description="暂无知识内容"
                className="rounded-2xl bg-muted py-32"
              />
            )}
          </div>
        </ScrollContainer>
      </div>

      <KnowledgeCardContextMenu
        menu={contextMenu}
        canUpdate={isManagementView && canUpdateKnowledge}
        canDelete={isManagementView && canDeleteKnowledge}
        onClose={() => setContextMenu(null)}
        onTogglePin={(item) => void handleSetPinned(item, !item.is_pinned)}
        onDelete={(id) => setDeleteConfirm({ kind: 'single', id })}
      />

      <ConfirmDialog
        open={deleteConfirm !== null}
        onOpenChange={(open) => {
          if (!open && !deleteKnowledge.isPending && !bulkDeleteKnowledge.isPending)
            setDeleteConfirm(null);
        }}
        title={deleteConfirm?.kind === 'bulk' ? '确认批量删除' : '确认删除'}
        description={
          deleteConfirm?.kind === 'bulk'
            ? `确定删除选中的 ${selectedIds.length} 篇知识吗？此操作不可恢复。`
            : '确定要删除该知识文档吗？'
        }
        confirmText={deleteConfirm?.kind === 'bulk' ? '批量删除' : '删除'}
        confirmVariant="destructive"
        isConfirming={deleteKnowledge.isPending || bulkDeleteKnowledge.isPending}
        onConfirm={() => void handleConfirmDelete()}
      />

      {activeDetailId !== null && (
        <KnowledgeDetailModal
          knowledgeId={activeDetailId}
          startInFocus={focusDetailId === activeDetailId}
          taskKnowledgeId={taskKnowledgeId || undefined}
          learning={learning}
          onClose={dismissDetailModal}
          onSelectKnowledge={(id) => {
            setFocusDetailId((prev) => (prev !== null ? id : null));
            if (routeKnowledgeIdNumber) setOverrideDetailId(id);
            else syncDetailHash(id);
          }}
          onDelete={(id) => {
            setDeleteConfirm({ kind: 'single', id });
            dismissDetailModal();
          }}
        />
      )}

      {activeCreateDraft && (
        <KnowledgeDetailModal
          {...activeCreateDraft}
          onClose={() => {
            setCreateDraft(null);
          }}
          onCreated={(id) => {
            setCreateDraft(null);
            syncDetailHash(id);
          }}
        />
      )}
    </div>
  );
};
