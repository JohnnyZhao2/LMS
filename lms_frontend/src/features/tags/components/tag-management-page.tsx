import * as React from 'react';
import { DndContext, DragOverlay, closestCenter } from '@dnd-kit/core';
import { SortableContext, arrayMove, rectSortingStrategy } from '@dnd-kit/sortable';
import { FolderInput, GitMerge, Hash, Layers, Plus, Shapes, Tag as TagIcon } from 'lucide-react';
import { toast } from 'sonner';

import {
  useBulkSetTagCategory,
  useCreateTag,
  useCreateTagCategory,
  useDeleteTag,
  useDeleteTagCategory,
  useMergeTag,
  useReorderSpaceTags,
  useReorderTagCategories,
  useTagCategories,
  useTags,
  useUpdateTag,
  useUpdateTagCategory,
} from '@/api/tags';
import { getTagCategoryIcon, groupTagsByCategory } from '@/components/tags/tag-category-meta';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { EmptyState } from '@/components/ui/empty-state';
import { PageWorkbench } from '@/components/ui/page-shell';
import { ScrollContainer } from '@/components/ui/scroll-container';
import { SearchInput } from '@/components/ui/search-input';
import { Skeleton } from '@/components/ui/skeleton';
import { useSortableListDnd } from '@/hooks/use-sortable-list-dnd';
import { useAuth } from '@/lib/auth';
import { showApiError } from '@/lib/error-handler';
import { cn } from '@/lib/utils';
import type { Tag, TagCategory, TagType } from '@/types/common';

import { TagCategorySidebar, type TagBrowserFilter } from './tag-category-sidebar';
import { TagFormDialog } from './tag-form-dialog';
import { SortableSpaceCell, TagGridCell } from './tag-grid-cell';
import { TagMergeDialog } from './tag-merge-dialog';

const EMPTY_TAGS: Tag[] = [];
const TAG_GRID_CLASS = 'grid grid-cols-[repeat(auto-fill,minmax(188px,1fr))] gap-2';

const typeLabel: Record<TagType, string> = {
  SPACE: '空间',
  TAG: '普通标签',
};

export const TagManagementPage: React.FC = () => {
  const { hasCapability } = useAuth();
  const canCreate = hasCapability('tags.add_tag');
  const canUpdate = hasCapability('tags.change_tag');
  const canDelete = hasCapability('tags.delete_tag');

  const [activeGroup, setActiveGroup] = React.useState<TagBrowserFilter>('spaces');
  const [search, setSearch] = React.useState('');
  const [dialogMode, setDialogMode] = React.useState<'create' | 'edit'>('create');
  const [editingTag, setEditingTag] = React.useState<Tag | null>(null);
  const [createDefaultCategoryId, setCreateDefaultCategoryId] = React.useState<number | null>(null);
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<
    { kind: 'tag'; item: Tag } | { kind: 'category'; item: TagCategory } | null
  >(null);
  const [selectedTagIds, setSelectedTagIds] = React.useState<number[]>([]);
  const [isMergeDialogOpen, setIsMergeDialogOpen] = React.useState(false);
  const [reorderedSpaceTags, setReorderedSpaceTags] = React.useState<{
    base: Tag[];
    items: Tag[];
  } | null>(null);

  const { data: categories = [] } = useTagCategories();
  const { data: rawSpaceTags = EMPTY_TAGS, isLoading: isLoadingSpaces } = useTags({
    tag_type: 'SPACE',
    include_usage: true,
  });
  const { data: ordinaryTags = EMPTY_TAGS, isLoading: isLoadingTags } = useTags({
    tag_type: 'TAG',
    include_usage: true,
  });

  const createTag = useCreateTag();
  const updateTag = useUpdateTag();
  const mergeTag = useMergeTag();
  const deleteTag = useDeleteTag();
  const reorderSpaceTags = useReorderSpaceTags();
  const bulkSetTagCategory = useBulkSetTagCategory();
  const createCategory = useCreateTagCategory();
  const updateCategory = useUpdateTagCategory();
  const deleteCategory = useDeleteTagCategory();
  const reorderCategories = useReorderTagCategories();

  const resolvedActiveGroup: TagBrowserFilter = React.useMemo(() => {
    if (
      typeof activeGroup === 'number' &&
      !categories.some((category) => category.id === activeGroup)
    ) {
      return 'all';
    }
    return activeGroup;
  }, [activeGroup, categories]);

  const isSpaceView = resolvedActiveGroup === 'spaces';
  const activeTab: TagType = isSpaceView ? 'SPACE' : 'TAG';

  const spaceTags =
    reorderedSpaceTags && reorderedSpaceTags.base === rawSpaceTags
      ? reorderedSpaceTags.items
      : rawSpaceTags;

  const trimmedSearch = search.trim();
  const isSearching = Boolean(trimmedSearch);

  const filteredSpaceTags = React.useMemo(() => {
    if (!trimmedSearch) return spaceTags;
    const keyword = trimmedSearch.toLowerCase();
    return spaceTags.filter((tag) => tag.name.toLowerCase().includes(keyword));
  }, [spaceTags, trimmedSearch]);

  const filteredOrdinaryTags = React.useMemo(() => {
    if (!trimmedSearch) return ordinaryTags;
    const keyword = trimmedSearch.toLowerCase();
    return ordinaryTags.filter(
      (tag) =>
        tag.name.toLowerCase().includes(keyword) ||
        (tag.category?.name?.toLowerCase().includes(keyword) ?? false),
    );
  }, [ordinaryTags, trimmedSearch]);

  const { groupedOrdinaryTags, countsByCategory, tagsByCategoryId, uncategorizedTags } =
    React.useMemo(() => {
      const grouped = groupTagsByCategory(filteredOrdinaryTags);
      const counts = new Map<number, number>();
      const byCat = new Map<number, Tag[]>();
      let uncategorized: Tag[] = [];
      for (const group of grouped) {
        if (group.category) {
          counts.set(group.category.id, group.tags.length);
          byCat.set(group.category.id, group.tags);
        } else {
          uncategorized = group.tags;
        }
      }
      return {
        groupedOrdinaryTags: grouped,
        countsByCategory: counts,
        tagsByCategoryId: byCat,
        uncategorizedTags: uncategorized,
      };
    }, [filteredOrdinaryTags]);

  const uncategorizedCount = uncategorizedTags.length;

  const displayedTags = React.useMemo(() => {
    if (resolvedActiveGroup === 'spaces') return filteredSpaceTags;
    if (resolvedActiveGroup === 'all') return filteredOrdinaryTags;
    if (resolvedActiveGroup === 'uncategorized') return uncategorizedTags;
    return tagsByCategoryId.get(resolvedActiveGroup) ?? EMPTY_TAGS;
  }, [
    filteredOrdinaryTags,
    filteredSpaceTags,
    resolvedActiveGroup,
    tagsByCategoryId,
    uncategorizedTags,
  ]);

  const sectionedTagGroups = React.useMemo(() => {
    if (resolvedActiveGroup !== 'all' || categories.length === 0) return null;
    return groupedOrdinaryTags.map(({ category, tags }) =>
      category
        ? {
            key: String(category.id),
            title: category.name,
            Icon: getTagCategoryIcon(category.name) ?? Layers,
            tags,
          }
        : {
            key: 'uncategorized',
            title: '未分类',
            Icon: Hash,
            tags,
          },
    );
  }, [categories.length, groupedOrdinaryTags, resolvedActiveGroup]);

  const validSelectedTagIds = React.useMemo(() => {
    const visibleIds = new Set(displayedTags.map((tag) => tag.id));
    return selectedTagIds.filter((id) => visibleIds.has(id));
  }, [displayedTags, selectedTagIds]);
  const selectedSet = React.useMemo(() => new Set(validSelectedTagIds), [validSelectedTagIds]);
  const selectedTags = React.useMemo(
    () => displayedTags.filter((tag) => selectedSet.has(tag.id)),
    [displayedTags, selectedSet],
  );
  const allDisplayedSelected =
    displayedTags.length > 0 && validSelectedTagIds.length === displayedTags.length;

  const isBusy =
    createCategory.isPending ||
    updateCategory.isPending ||
    reorderCategories.isPending ||
    reorderSpaceTags.isPending ||
    bulkSetTagCategory.isPending;

  const canDragSpace = isSpaceView && canUpdate && !isSearching && displayedTags.length > 1;
  const sortableItems = React.useMemo(
    () => displayedTags.map((tag) => ({ key: String(tag.id), tag })),
    [displayedTags],
  );
  const {
    sensors,
    draggingItem,
    draggingItemWidth,
    clearDragState,
    handleDragStart,
    handleDragEnd,
  } = useSortableListDnd({
    items: sortableItems,
    onSelectItem: () => undefined,
    onReorderItems: (activeKey, overKey) => {
      if (!canDragSpace || isBusy) return;
      const oldIndex = displayedTags.findIndex((t) => String(t.id) === activeKey);
      const newIndex = displayedTags.findIndex((t) => String(t.id) === overKey);
      if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) return;
      const next = arrayMove(displayedTags, oldIndex, newIndex);
      void handleReorderSpaces(next.map((t) => t.id));
    },
  });

  const activeGroupTitle = React.useMemo(() => {
    if (resolvedActiveGroup === 'spaces') return '空间';
    if (resolvedActiveGroup === 'all') return '全部标签';
    if (resolvedActiveGroup === 'uncategorized') return '未分类';
    return categories.find((c) => c.id === resolvedActiveGroup)?.name ?? '全部标签';
  }, [categories, resolvedActiveGroup]);

  const defaultCreateCategoryId =
    typeof resolvedActiveGroup === 'number' ? resolvedActiveGroup : null;

  const handleGroupChange = (nextGroup: TagBrowserFilter) => {
    if (nextGroup !== resolvedActiveGroup) {
      setSelectedTagIds([]);
    }
    setActiveGroup(nextGroup);
  };

  const openCreateDialog = (categoryId: number | null = defaultCreateCategoryId) => {
    setDialogMode('create');
    setEditingTag(null);
    setCreateDefaultCategoryId(activeTab === 'SPACE' ? null : categoryId);
    setIsDialogOpen(true);
  };

  const openEditDialog = (item: Tag) => {
    setDialogMode('edit');
    setEditingTag(item);
    setIsDialogOpen(true);
  };

  const openDeleteTagDialog = (item: Tag) => {
    setDeleteTarget({ kind: 'tag', item });
  };

  const renderOrdinaryTagGrid = (tags: Tag[]) => (
    <div className={TAG_GRID_CLASS}>
      {tags.map((tag) => (
        <TagGridCell
          key={tag.id}
          tag={tag}
          isSpace={false}
          isSelected={selectedSet.has(tag.id)}
          canUpdate={canUpdate}
          canDelete={canDelete}
          onToggleSelect={handleToggleTagSelection}
          onEdit={openEditDialog}
          onDelete={openDeleteTagDialog}
        />
      ))}
    </div>
  );

  const fallbackSearchSwitch: { target: TagBrowserFilter; label: string } | null = !isSearching
    ? null
    : resolvedActiveGroup !== 'all' && filteredOrdinaryTags.length > 0
      ? { target: 'all', label: `查看全部标签中的 ${filteredOrdinaryTags.length} 个匹配` }
      : !isSpaceView && filteredSpaceTags.length > 0
        ? { target: 'spaces', label: `查看空间中的 ${filteredSpaceTags.length} 个匹配` }
        : null;

  const handleSubmit = async (payload: {
    name: string;
    tag_type: TagType;
    color?: string;
    category_id?: number | null;
  }) => {
    try {
      if (dialogMode === 'create') {
        await createTag.mutateAsync({ ...payload, allow_reuse: false });
        toast.success(`${typeLabel[payload.tag_type]}已创建`);
      } else if (editingTag) {
        await updateTag.mutateAsync({ id: editingTag.id, data: payload });
        toast.success('标签已更新');
      }
      if (payload.tag_type === 'SPACE') {
        setActiveGroup('spaces');
      } else if (resolvedActiveGroup === 'spaces') {
        setActiveGroup(payload.category_id ?? 'all');
      }
      setIsDialogOpen(false);
    } catch (error) {
      showApiError(error, '保存失败');
    }
  };

  const handleToggleTagSelection = (tagId: number) => {
    setSelectedTagIds((current) =>
      current.includes(tagId) ? current.filter((id) => id !== tagId) : [...current, tagId],
    );
  };

  const handleToggleAllDisplayed = () => {
    setSelectedTagIds(allDisplayedSelected ? [] : displayedTags.map((tag) => tag.id));
  };

  const handleMerge = async ({
    mergedName,
    categoryId,
  }: {
    mergedName: string;
    categoryId: number | null;
  }) => {
    if (validSelectedTagIds.length < 2 || !mergedName) return;
    try {
      await mergeTag.mutateAsync({
        source_tag_ids: validSelectedTagIds,
        merged_name: mergedName,
        ...(activeTab === 'TAG' && { category_id: categoryId }),
      });
      toast.success('标签已合并');
      setSelectedTagIds([]);
      setIsMergeDialogOpen(false);
    } catch (error) {
      showApiError(error, '合并失败');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.kind === 'category') {
        await deleteCategory.mutateAsync(deleteTarget.item.id);
        toast.success('分组已删除，下属标签已变为未分类');
      } else {
        await deleteTag.mutateAsync(deleteTarget.item.id);
        toast.success('标签已删除');
      }
      setDeleteTarget(null);
    } catch (error) {
      showApiError(error, '删除失败');
    }
  };

  const handleCreateCategory = async (name: string): Promise<boolean> => {
    try {
      await createCategory.mutateAsync({ name });
      toast.success('分组已创建');
      return true;
    } catch (error) {
      showApiError(error, '创建分组失败');
      return false;
    }
  };

  const handleRenameCategory = async (id: number, name: string): Promise<boolean> => {
    try {
      await updateCategory.mutateAsync({ id, data: { name } });
      toast.success('分组名称已更新');
      return true;
    } catch (error) {
      showApiError(error, '更新分组失败');
      return false;
    }
  };

  const handleReorderCategories = async (orderedIds: number[]) => {
    try {
      await reorderCategories.mutateAsync({ ordered_category_ids: orderedIds });
      toast.success('分组顺序已更新');
    } catch (error) {
      showApiError(error, '调整分组顺序失败');
    }
  };

  async function handleReorderSpaces(orderedIds: number[]) {
    if (trimmedSearch || reorderSpaceTags.isPending) return;
    const byId = new Map(spaceTags.map((tag) => [tag.id, tag]));
    const nextSpaceTags = orderedIds.map((id) => byId.get(id)).filter((t): t is Tag => Boolean(t));
    if (nextSpaceTags.length !== spaceTags.length) return;
    setReorderedSpaceTags({ base: rawSpaceTags, items: nextSpaceTags });
    try {
      await reorderSpaceTags.mutateAsync({ ordered_tag_ids: orderedIds });
      toast.success('空间顺序已更新');
    } catch (error) {
      setReorderedSpaceTags(null);
      showApiError(error, '排序更新失败');
    }
  }

  const handleBulkMoveCategory = async (tagIds: number[], categoryId: number | null) => {
    try {
      const res = await bulkSetTagCategory.mutateAsync({
        tag_ids: tagIds,
        category_id: categoryId,
      });
      toast.success(`已移动 ${res.updated} 个标签的分组`);
      setSelectedTagIds([]);
    } catch (error) {
      showApiError(error, '批量移分组失败');
    }
  };

  const isLoading = isSpaceView ? isLoadingSpaces : isLoadingTags;

  return (
    <PageWorkbench className="gap-0">
      <section className="grid h-full min-h-[480px] grid-cols-1 overflow-hidden rounded-xl border border-border/70 bg-card lg:min-h-0 lg:grid-cols-[232px_minmax(0,1fr)]">
        <TagCategorySidebar
          activeGroup={resolvedActiveGroup}
          onActiveGroupChange={handleGroupChange}
          categories={categories}
          spaceCount={filteredSpaceTags.length}
          ordinaryTagCount={filteredOrdinaryTags.length}
          uncategorizedCount={uncategorizedCount}
          countsByCategory={countsByCategory}
          canCreate={canCreate}
          canUpdate={canUpdate}
          canDelete={canDelete}
          isBusy={isBusy}
          onCreateCategory={handleCreateCategory}
          onRenameCategory={handleRenameCategory}
          onDeleteCategory={(cat) => setDeleteTarget({ kind: 'category', item: cat })}
          onReorderCategories={handleReorderCategories}
        />

        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-card">
          <div
            className={cn(
              'flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border/60 px-4 py-2 transition-colors',
              validSelectedTagIds.length > 0 && 'bg-interaction-surface',
            )}
          >
            {validSelectedTagIds.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span className="font-semibold text-foreground">
                  已选{' '}
                  <span className="tabular-nums text-primary">{validSelectedTagIds.length}</span> 个
                </span>
                {displayedTags.length > 0 && (
                  <Button
                    type="button"
                    variant="link"
                    size="none"
                    onClick={handleToggleAllDisplayed}
                    className="text-xs font-medium hover:text-primary"
                  >
                    {allDisplayedSelected ? '取消全选' : '全选当前'}
                  </Button>
                )}

                {!isSpaceView && canUpdate && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        disabled={isBusy}
                        className="gap-1.5"
                      >
                        <FolderInput className="h-3.5 w-3.5" />
                        移至分组
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-48">
                      <DropdownMenuItem
                        onSelect={() => void handleBulkMoveCategory(validSelectedTagIds, null)}
                        className="text-text-muted"
                      >
                        <Hash className="opacity-70" />
                        <span>未分类</span>
                      </DropdownMenuItem>
                      {categories.map((category) => {
                        const CategoryIcon = getTagCategoryIcon(category.name) ?? Layers;
                        return (
                          <DropdownMenuItem
                            key={category.id}
                            onSelect={() =>
                              void handleBulkMoveCategory(validSelectedTagIds, category.id)
                            }
                          >
                            <CategoryIcon className="opacity-70" />
                            <span className="truncate">{category.name}</span>
                          </DropdownMenuItem>
                        );
                      })}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}

                {canUpdate && validSelectedTagIds.length >= 2 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => setIsMergeDialogOpen(true)}
                    className="gap-1.5"
                  >
                    <GitMerge className="h-3.5 w-3.5" />
                    {isSpaceView ? '合并空间' : '合并标签'}
                  </Button>
                )}

                {isSpaceView && canUpdate && validSelectedTagIds.length === 1 && (
                  <span className="text-xs text-text-muted">再选 1 个可合并</span>
                )}

                <Button
                  type="button"
                  variant="link"
                  size="none"
                  onClick={() => setSelectedTagIds([])}
                  className="px-1 text-xs font-medium"
                >
                  取消
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2.5 text-xs">
                <span className="text-base font-semibold tracking-[-0.01em] text-foreground">
                  {activeGroupTitle}
                </span>
                <span className="text-text-muted tabular-nums">· {displayedTags.length}</span>
                {canDragSpace && (
                  <span className="hidden text-text-muted/65 sm:inline">拖拽调整顺序</span>
                )}
                {canUpdate && displayedTags.length > 0 && (
                  <Button
                    type="button"
                    variant="link"
                    size="none"
                    onClick={handleToggleAllDisplayed}
                    className="text-xs font-medium hover:text-primary"
                  >
                    全选
                  </Button>
                )}
              </div>
            )}

            <div className="flex w-full items-center gap-2 sm:w-auto">
              <SearchInput
                value={search}
                onChange={setSearch}
                onClear={() => setSearch('')}
                placeholder="搜索空间或标签名称"
                className="w-full sm:w-60"
                inputClassName="h-[2.125rem] rounded-lg"
              />
              {validSelectedTagIds.length === 0 && canCreate && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => openCreateDialog(defaultCreateCategoryId)}
                  className="shrink-0"
                >
                  <Plus />
                  {isSpaceView ? '新建空间' : '新建标签'}
                </Button>
              )}
            </div>
          </div>

          <ScrollContainer className="min-h-0 flex-1 overflow-y-auto p-4">
            {isLoading ? (
              <div className={TAG_GRID_CLASS}>
                {Array.from({ length: 12 }).map((_, index) => (
                  <Skeleton key={index} className="h-9 rounded-lg" />
                ))}
              </div>
            ) : displayedTags.length === 0 ? (
              <EmptyState
                icon={isSpaceView ? Shapes : TagIcon}
                iconSize="sm"
                description={
                  isSpaceView
                    ? isSearching
                      ? '没有匹配的空间'
                      : '暂无空间'
                    : isSearching
                      ? '当前分组下没有匹配的标签'
                      : '当前分组暂无标签'
                }
                className="py-16"
              >
                {isSearching
                  ? fallbackSearchSwitch && (
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => handleGroupChange(fallbackSearchSwitch.target)}
                        className="mt-4"
                      >
                        {fallbackSearchSwitch.label}
                      </Button>
                    )
                  : canCreate && (
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => openCreateDialog(defaultCreateCategoryId)}
                        className="mt-4 gap-1"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {isSpaceView ? '新建空间' : '新建标签'}
                      </Button>
                    )}
              </EmptyState>
            ) : isSpaceView ? (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragStart={handleDragStart}
                onDragCancel={clearDragState}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={displayedTags.map((t) => String(t.id))}
                  strategy={rectSortingStrategy}
                >
                  <div className={TAG_GRID_CLASS}>
                    {displayedTags.map((tag) => (
                      <SortableSpaceCell
                        key={tag.id}
                        tag={tag}
                        isSpace
                        isSelected={selectedSet.has(tag.id)}
                        canUpdate={canUpdate}
                        canDelete={canDelete}
                        dragDisabled={!canDragSpace || isBusy}
                        onToggleSelect={handleToggleTagSelection}
                        onEdit={openEditDialog}
                        onDelete={openDeleteTagDialog}
                      />
                    ))}
                  </div>
                </SortableContext>
                <DragOverlay>
                  {draggingItem?.tag ? (
                    <div style={draggingItemWidth ? { width: draggingItemWidth } : undefined}>
                      <SortableSpaceCell
                        tag={draggingItem.tag}
                        isSpace
                        isSelected={selectedSet.has(draggingItem.tag.id)}
                        canUpdate={canUpdate}
                        canDelete={canDelete}
                        dragDisabled
                        isOverlay
                        onToggleSelect={() => undefined}
                        onEdit={() => undefined}
                        onDelete={() => undefined}
                      />
                    </div>
                  ) : null}
                </DragOverlay>
              </DndContext>
            ) : sectionedTagGroups ? (
              <div className="space-y-5">
                {sectionedTagGroups.map(({ key, title, Icon, tags: groupTags }) => (
                  <section key={key} className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-text-muted">
                      <Icon className="h-3.5 w-3.5 opacity-75" />
                      <span>{title}</span>
                      <span className="text-[11px] tabular-nums opacity-65">
                        · {groupTags.length}
                      </span>
                    </div>
                    {renderOrdinaryTagGrid(groupTags)}
                  </section>
                ))}
              </div>
            ) : (
              renderOrdinaryTagGrid(displayedTags)
            )}
          </ScrollContainer>
        </div>
      </section>

      <TagFormDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        mode={dialogMode}
        initialTagType={editingTag?.tag_type ?? activeTab}
        categories={categories}
        defaultCategoryId={createDefaultCategoryId}
        tag={editingTag}
        onSubmit={handleSubmit}
        isSubmitting={createTag.isPending || updateTag.isPending}
      />

      <TagMergeDialog
        open={isMergeDialogOpen}
        onOpenChange={setIsMergeDialogOpen}
        tagType={activeTab}
        selectedTags={selectedTags}
        categories={categories}
        isSubmitting={mergeTag.isPending}
        onConfirm={handleMerge}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={deleteTarget?.kind === 'category' ? '删除分组' : '删除标签'}
        description={
          deleteTarget
            ? deleteTarget.kind === 'category'
              ? `确认删除分组「${deleteTarget.item.name}」吗？该分组下的标签不会被删除，而是变为未分类。`
              : `确认删除「${deleteTarget.item.name}」吗？相关知识或题目引用会被同步清理。`
            : ''
        }
        confirmText="删除"
        confirmVariant="destructive"
        onConfirm={handleDelete}
        isConfirming={
          deleteTarget?.kind === 'category' ? deleteCategory.isPending : deleteTag.isPending
        }
      />
    </PageWorkbench>
  );
};
