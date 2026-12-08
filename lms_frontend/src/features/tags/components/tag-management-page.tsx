import * as React from 'react';
import { DndContext, DragOverlay, closestCenter } from '@dnd-kit/core';
import { SortableContext, arrayMove, rectSortingStrategy } from '@dnd-kit/sortable';
import { GitMerge, Hash, Pencil, Shapes, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import { SelectionIndicator } from '@/components/common/selection-indicator';
import { Button } from '@/components/ui/button';
import { CircleButton } from '@/components/ui/circle-button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { PageShell } from '@/components/ui/page-shell';
import { SearchInput } from '@/components/ui/search-input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useAuth } from '@/lib/auth';
import { useSortableListDnd } from '@/hooks/use-sortable-list-dnd';
import { cn } from '@/lib/utils';
import type { Tag, TagType } from '@/types/common';
import { showApiError } from '@/lib/error-handler';

import {
  useCreateTag,
  useDeleteTag,
  useMergeTag,
  useReorderSpaceTags,
  useTags,
  useUpdateTag,
} from '@/api/tags';
import { SortableSpaceTagItem } from './sortable-space-tag-item';
import { SpaceTagQuickCreateDialog } from '@/components/tags/space-tag-quick-create-dialog';
import { TagFormDialog } from './tag-form-dialog';

const EMPTY_TAGS: Tag[] = [];

const typeLabel: Record<TagType, string> = {
  SPACE: '空间',
  TAG: '普通标签',
};

/** 空间 / 普通标签 分段选项 */
const TAG_TYPE_SEGMENT_OPTIONS: { label: string; value: TagType }[] = [
  { label: '空间', value: 'SPACE' },
  { label: '普通标签', value: 'TAG' },
];

type ApplicableScope = 'all' | 'knowledge' | 'question';

const TAG_SCOPE_SEGMENT_OPTIONS: { label: string; value: ApplicableScope }[] = [
  { label: '全部范围', value: 'all' },
  { label: '知识', value: 'knowledge' },
  { label: '题目', value: 'question' },
];

const getTagRingColor = (tag: Tag) => {
  if (tag.tag_type === 'SPACE') {
    return tag.color || 'var(--theme-primary)';
  }
  if (tag.allow_knowledge && tag.allow_question) {
    return '#111827';
  }
  if (tag.allow_knowledge) {
    return '#16a34a';
  }
  return '#2563eb';
};

export const TagManagementPage: React.FC = () => {
  const { hasCapability } = useAuth();
  const canCreate = hasCapability('tags.add_tag');
  const canUpdate = hasCapability('tags.change_tag');
  const canDelete = hasCapability('tags.delete_tag');

  const [activeTab, setActiveTab] = React.useState<TagType>('SPACE');
  const [applicableScope, setApplicableScope] = React.useState<ApplicableScope>('all');
  const [searchInput, setSearchInput] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [dialogMode, setDialogMode] = React.useState<'create' | 'edit'>('create');
  const [editingTag, setEditingTag] = React.useState<Tag | null>(null);
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);
  const [isSpaceDialogOpen, setIsSpaceDialogOpen] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<Tag | null>(null);
  const [selectedTagIds, setSelectedTagIds] = React.useState<number[]>([]);
  const [isMergeDialogOpen, setIsMergeDialogOpen] = React.useState(false);
  const [mergedName, setMergedName] = React.useState('');
  const [reorderedSpaceTags, setReorderedSpaceTags] = React.useState<{
    base: Tag[];
    items: Tag[];
  } | null>(null);

  const handleActiveTabChange = (nextTab: TagType) => {
    setActiveTab(nextTab);
    if (nextTab === 'SPACE') {
      setApplicableScope('all');
    }
  };

  const { data: tags = EMPTY_TAGS, isLoading } = useTags({
    tag_type: activeTab,
    search: search || undefined,
    applicable_to: activeTab === 'TAG' && applicableScope !== 'all' ? applicableScope : undefined,
  });
  const createTag = useCreateTag();
  const updateTag = useUpdateTag();
  const mergeTag = useMergeTag();
  const deleteTag = useDeleteTag();
  const reorderSpaceTags = useReorderSpaceTags();

  const spaceTags =
    reorderedSpaceTags && reorderedSpaceTags.base === tags
      ? reorderedSpaceTags.items
      : activeTab === 'SPACE'
        ? tags
        : EMPTY_TAGS;
  const validSelectedTagIds = React.useMemo(
    () => selectedTagIds.filter((id) => tags.some((tag) => tag.id === id)),
    [selectedTagIds, tags],
  );

  const handleSubmit = async (payload: {
    name: string;
    tag_type: TagType;
    color?: string;
    allow_knowledge: boolean;
    allow_question: boolean;
  }) => {
    try {
      if (dialogMode === 'create') {
        await createTag.mutateAsync({
          ...payload,
        });
        toast.success(`${typeLabel[payload.tag_type]}已创建`);
      } else if (editingTag) {
        await updateTag.mutateAsync({
          id: editingTag.id,
          data: payload,
        });
        toast.success('标签已更新');
      }
      handleActiveTabChange(payload.tag_type);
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

  const handleMerge = async () => {
    if (validSelectedTagIds.length < 2 || !mergedName.trim()) return;
    try {
      await mergeTag.mutateAsync({
        source_tag_ids: validSelectedTagIds,
        merged_name: mergedName.trim(),
      });
      toast.success('标签已合并');
      setSelectedTagIds([]);
      setMergedName('');
      setIsMergeDialogOpen(false);
    } catch (error) {
      showApiError(error, '合并失败');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteTag.mutateAsync(deleteTarget.id);
      toast.success('标签已删除');
      setDeleteTarget(null);
    } catch (error) {
      showApiError(error, '删除失败');
    }
  };

  const handleSpaceDialogSubmit = async ({ name, color }: { name: string; color: string }) => {
    try {
      await createTag.mutateAsync({
        name,
        tag_type: 'SPACE',
        color,
      });
      toast.success('space 已添加');
      setIsSpaceDialogOpen(false);
    } catch (error) {
      showApiError(error, '添加失败');
    }
  };

  const handleSpaceTagReorder = async (activeKey: string, overKey: string) => {
    if (activeTab !== 'SPACE' || !!search || reorderSpaceTags.isPending) {
      return;
    }

    const oldIndex = spaceTags.findIndex((tag) => tag.id === Number(activeKey));
    const newIndex = spaceTags.findIndex((tag) => tag.id === Number(overKey));
    if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) {
      return;
    }

    const nextSpaceTags = arrayMove(spaceTags, oldIndex, newIndex);
    setReorderedSpaceTags({ base: tags, items: nextSpaceTags });

    try {
      await reorderSpaceTags.mutateAsync({
        ordered_tag_ids: nextSpaceTags.map((tag) => tag.id),
      });
      toast.success('空间顺序已更新');
    } catch (error) {
      setReorderedSpaceTags(null);
      showApiError(error, '排序更新失败');
    }
  };

  const visibleTags = activeTab === 'SPACE' && !search ? spaceTags : tags;
  const canDragSpaceTags = activeTab === 'SPACE' && canUpdate && !search && visibleTags.length > 1;
  const visibleSpaceTagIds = React.useMemo(
    () => visibleTags.map((tag) => String(tag.id)),
    [visibleTags],
  );
  const sortableSpaceTags = React.useMemo(
    () => visibleTags.map((tag) => ({ key: String(tag.id), tag })),
    [visibleTags],
  );
  const {
    sensors,
    draggingItem,
    draggingItemWidth,
    clearDragState,
    handleDragStart,
    handleDragEnd,
  } = useSortableListDnd({
    items: sortableSpaceTags,
    onSelectItem: () => undefined,
    onReorderItems: handleSpaceTagReorder,
  });

  return (
    <PageShell>
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:gap-3">
        <div className="flex w-full flex-col gap-3 sm:w-auto">
          <SegmentedControl
            className="w-full max-w-sm shrink-0 sm:w-auto"
            options={TAG_TYPE_SEGMENT_OPTIONS}
            value={activeTab}
            onChange={(v) => handleActiveTabChange(v as TagType)}
          />
          {activeTab === 'TAG' && (
            <SegmentedControl
              className="w-full max-w-sm shrink-0 sm:w-auto"
              options={TAG_SCOPE_SEGMENT_OPTIONS}
              value={applicableScope}
              onChange={(v) => setApplicableScope(v as ApplicableScope)}
            />
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
          <SearchInput
            value={searchInput}
            onChange={setSearchInput}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                setSearch(searchInput.trim());
              }
            }}
            placeholder="搜索标签名称"
            className="w-full sm:w-[20rem] sm:max-w-full sm:shrink-0"
          />
          {canUpdate && validSelectedTagIds.length >= 2 && (
            <Button
              variant="outline"
              size="sm"
              className="h-10 shrink-0 rounded-full border-white/80 px-4 text-[12px] font-semibold tracking-[0.08em] text-foreground shadow-[0_12px_28px_rgba(15,23,42,0.08)]"
              onClick={() => {
                setMergedName('');
                setIsMergeDialogOpen(true);
              }}
            >
              <GitMerge className="h-3.5 w-3.5" />
              合并标签
              <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-foreground px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                {validSelectedTagIds.length}
              </span>
            </Button>
          )}
          {canCreate &&
            (activeTab === 'SPACE' ? (
              <CircleButton
                onClick={() => {
                  setIsSpaceDialogOpen(true);
                }}
                label="新建空间"
                className="shrink-0"
              />
            ) : (
              <CircleButton
                onClick={() => {
                  setDialogMode('create');
                  setEditingTag(null);
                  setIsDialogOpen(true);
                }}
                label={`新建${typeLabel[activeTab]}`}
                className="shrink-0"
              />
            ))}
        </div>
      </div>

      <div className="flex flex-1 min-h-0 flex-col">
        {isLoading ? (
          <div className="flex flex-wrap gap-3">
            {Array.from({ length: 16 }).map((_, index) => (
              <div
                key={index}
                className="h-12 w-32 animate-pulse rounded-full border border-border/60 bg-muted/50"
              />
            ))}
          </div>
        ) : visibleTags.length === 0 ? (
          <EmptyState
            icon={
              activeTab === 'SPACE' ? (
                <Shapes className="h-12 w-12" />
              ) : (
                <Hash className="h-12 w-12" />
              )
            }
            title={`暂无${typeLabel[activeTab]}`}
            description={
              search ? '没有匹配的标签，换个关键词试试。' : '创建后会以胶囊形式集中展示在这里。'
            }
            className="rounded-xl border border-dashed border-border/70 bg-muted/20"
          />
        ) : (
          <div className="flex flex-col gap-2.5">
            {activeTab === 'SPACE' && canUpdate && (
              <p className="text-[11px] font-medium text-text-muted">
                {search ? '搜索结果不支持拖拽排序' : '拖动卡片调整顺序'}
              </p>
            )}
            {activeTab === 'SPACE' ? (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragStart={handleDragStart}
                onDragCancel={clearDragState}
                onDragEnd={handleDragEnd}
              >
                <SortableContext items={visibleSpaceTagIds} strategy={rectSortingStrategy}>
                  <div className="flex flex-wrap content-start gap-3">
                    {visibleTags.map((tag) => {
                      const accentColor = getTagRingColor(tag);
                      const isSelected = validSelectedTagIds.includes(tag.id);

                      return (
                        <SortableSpaceTagItem
                          key={tag.id}
                          tag={tag}
                          accentColor={accentColor}
                          isSelected={isSelected}
                          canUpdate={canUpdate}
                          canDelete={canDelete}
                          dragDisabled={!canDragSpaceTags || reorderSpaceTags.isPending}
                          onClick={() => handleToggleTagSelection(tag.id)}
                          onEdit={() => {
                            setDialogMode('edit');
                            setEditingTag(tag);
                            setIsDialogOpen(true);
                          }}
                          onDelete={() => {
                            setDeleteTarget(tag);
                          }}
                        />
                      );
                    })}
                  </div>
                </SortableContext>
                <DragOverlay>
                  {draggingItem?.tag ? (
                    <div style={draggingItemWidth ? { width: draggingItemWidth } : undefined}>
                      <SortableSpaceTagItem
                        tag={draggingItem.tag}
                        accentColor={getTagRingColor(draggingItem.tag)}
                        isSelected={validSelectedTagIds.includes(draggingItem.tag.id)}
                        canUpdate={canUpdate}
                        canDelete={canDelete}
                        dragDisabled
                        isOverlay
                        onClick={() => undefined}
                        onEdit={() => undefined}
                        onDelete={() => undefined}
                      />
                    </div>
                  ) : null}
                </DragOverlay>
              </DndContext>
            ) : (
              <div className="flex flex-wrap content-start gap-3">
                {visibleTags.map((tag) => {
                  const accentColor = getTagRingColor(tag);
                  const isSelected = validSelectedTagIds.includes(tag.id);

                  return (
                    <article
                      key={tag.id}
                      onClick={() => handleToggleTagSelection(tag.id)}
                      className={cn(
                        'group relative inline-flex min-w-0 max-w-full cursor-pointer items-center gap-2.5 rounded-full border pl-3 pr-2 py-2 text-left transition-all duration-200',
                        isSelected && 'ring-2 ring-primary/35',
                        'border-border/70 bg-[linear-gradient(135deg,rgba(255,255,255,0.98),rgba(248,250,252,0.98))] shadow-[0_10px_24px_rgba(15,23,42,0.06)]',
                      )}
                      style={
                        accentColor
                          ? {
                              boxShadow: `0 12px 30px color-mix(in srgb, ${accentColor} 20%, transparent)`,
                            }
                          : undefined
                      }
                    >
                      <SelectionIndicator
                        color={accentColor}
                        selected={isSelected}
                        className="transition-all"
                      />

                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                        <h3 className="max-w-[14rem] truncate pr-1 text-[13px] font-semibold text-foreground">
                          {tag.name}
                        </h3>
                      </div>

                      {(canUpdate || canDelete) && (
                        <div className="ml-1 flex shrink-0 items-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                          {canUpdate && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 w-7 rounded-full p-0 text-text-muted hover:bg-black/5 hover:text-foreground"
                              onClick={(event) => {
                                event.stopPropagation();
                                setDialogMode('edit');
                                setEditingTag(tag);
                                setIsDialogOpen(true);
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {canDelete && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 w-7 rounded-full p-0 text-text-muted hover:bg-destructive/10 hover:text-destructive"
                              onClick={(event) => {
                                event.stopPropagation();
                                setDeleteTarget(tag);
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      <TagFormDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        mode={dialogMode}
        initialTagType={editingTag?.tag_type ?? activeTab}
        tag={editingTag}
        onSubmit={handleSubmit}
        isSubmitting={createTag.isPending || updateTag.isPending}
      />

      <SpaceTagQuickCreateDialog
        open={isSpaceDialogOpen}
        onOpenChange={setIsSpaceDialogOpen}
        mode="create"
        onSubmit={handleSpaceDialogSubmit}
        isSubmitting={createTag.isPending}
      />

      <Dialog
        open={isMergeDialogOpen}
        onOpenChange={(open) => {
          setIsMergeDialogOpen(open);
          if (!open) {
            setMergedName('');
          }
        }}
      >
        <DialogContent className="max-w-[540px]">
          <DialogHeader>
            <DialogTitle>{activeTab === 'SPACE' ? '合并这组空间' : '合并这组标签'}</DialogTitle>
            <DialogDescription>
              已选 {validSelectedTagIds.length} 个{activeTab === 'SPACE' ? '空间' : '普通标签'}
              ，输入一个统一名称后，系统会把引用关系收束到同一个标签上。
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 pt-1">
            <div className="space-y-2">
              <p className="text-xs font-medium text-text-muted">已选标签</p>
              <div className="flex flex-wrap gap-2">
                {tags
                  .filter((tag) => validSelectedTagIds.includes(tag.id))
                  .map((tag) => (
                    <span
                      key={tag.id}
                      className="inline-flex items-center rounded-md border border-border bg-muted/60 px-2.5 py-1 text-xs font-medium text-foreground"
                    >
                      {tag.name}
                    </span>
                  ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-text-muted">合并后名称</p>
              <Input
                value={mergedName}
                onChange={(event) => setMergedName(event.target.value)}
                placeholder="输入合并后的标签名"
                className="h-11 bg-card px-3.5 text-sm font-medium"
              />
              <p className="text-xs leading-5 text-text-muted">
                合并后只保留一个标签实体，其他已选标签会被移除，知识和题目的引用关系会自动迁移。
              </p>
            </div>
          </div>

          <DialogFooter className="mt-2 gap-2 border-t border-border/70 pt-4 sm:space-x-0">
            <Button
              variant="outline"
              onClick={() => {
                setIsMergeDialogOpen(false);
                setMergedName('');
              }}
            >
              取消
            </Button>
            <Button
              onClick={() => void handleMerge()}
              disabled={validSelectedTagIds.length < 2 || !mergedName.trim() || mergeTag.isPending}
            >
              {mergeTag.isPending ? '合并中...' : '确认合并'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="删除标签"
        description={
          deleteTarget ? `确认删除「${deleteTarget.name}」吗？相关知识或题目引用会被同步清理。` : ''
        }
        confirmText="删除"
        confirmVariant="destructive"
        onConfirm={handleDelete}
        isConfirming={deleteTag.isPending}
      />
    </PageShell>
  );
};
