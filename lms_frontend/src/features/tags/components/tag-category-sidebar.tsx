import * as React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Hash,
  Layers,
  MoreHorizontal,
  Pencil,
  Plus,
  Shapes,
  Tag as TagIcon,
  Trash2,
  X,
} from 'lucide-react';

import { getTagCategoryIcon } from '@/components/tags/tag-category-meta';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { ScrollContainer } from '@/components/ui/scroll-container';
import { cn } from '@/lib/utils';
import type { TagCategory } from '@/types/common';

export type TagBrowserFilter = 'spaces' | 'all' | 'uncategorized' | number;

interface TagCategorySidebarProps {
  activeGroup: TagBrowserFilter;
  onActiveGroupChange: (group: TagBrowserFilter) => void;
  categories: TagCategory[];
  spaceCount: number;
  ordinaryTagCount: number;
  uncategorizedCount: number;
  countsByCategory: Map<number, number>;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  isBusy: boolean;
  onCreateCategory: (name: string) => Promise<boolean>;
  onRenameCategory: (id: number, name: string) => Promise<boolean>;
  onDeleteCategory: (category: TagCategory) => void;
  onReorderCategories: (orderedIds: number[]) => Promise<void>;
}

interface InlineCategoryEditorProps {
  initialValue?: string;
  placeholder?: string;
  confirmLabel: string;
  cancelLabel: string;
  isBusy: boolean;
  className?: string;
  onConfirm: (name: string) => Promise<boolean>;
  onCancel: () => void;
}

const InlineCategoryEditor: React.FC<InlineCategoryEditorProps> = ({
  initialValue = '',
  placeholder,
  confirmLabel,
  cancelLabel,
  isBusy,
  className,
  onConfirm,
  onCancel,
}) => {
  const [value, setValue] = React.useState(initialValue);

  const handleSubmit = async () => {
    const trimmed = value.trim();
    if (!trimmed || isBusy) return;
    if (await onConfirm(trimmed)) {
      onCancel();
    }
  };

  return (
    <div className={cn('flex items-center gap-1 px-1', className)}>
      <Input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') void handleSubmit();
          if (e.key === 'Escape') onCancel();
        }}
        placeholder={placeholder}
        maxLength={50}
        className="h-7 flex-1 px-2 text-xs"
        autoFocus
      />
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        className="shrink-0 text-primary"
        disabled={!value.trim() || isBusy}
        onClick={() => void handleSubmit()}
        aria-label={confirmLabel}
      >
        <Check className="h-3.5 w-3.5" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        className="shrink-0 text-text-muted"
        onClick={onCancel}
        aria-label={cancelLabel}
      >
        <X className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
};

export const TagCategorySidebar: React.FC<TagCategorySidebarProps> = ({
  activeGroup,
  onActiveGroupChange,
  categories,
  spaceCount,
  ordinaryTagCount,
  uncategorizedCount,
  countsByCategory,
  canCreate,
  canUpdate,
  canDelete,
  isBusy,
  onCreateCategory,
  onRenameCategory,
  onDeleteCategory,
  onReorderCategories,
}) => {
  const [isAddingGroup, setIsAddingGroup] = React.useState(false);
  const [editingCatId, setEditingCatId] = React.useState<number | null>(null);
  const [openMenuCatId, setOpenMenuCatId] = React.useState<number | null>(null);
  const suppressMenuFocusRestoreRef = React.useRef(false);

  const moveCategory = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= categories.length || isBusy) return;
    const ids = categories.map((c) => c.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    void onReorderCategories(ids);
  };

  const navItemClass = (active: boolean) =>
    cn(
      'flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors',
      active
        ? 'bg-muted-hover/65 font-semibold text-foreground'
        : 'font-medium text-text-muted hover:bg-muted-hover/35 hover:text-foreground',
    );

  return (
    <aside className="flex min-h-0 flex-col border-b border-border/60 bg-muted/35 lg:border-r lg:border-b-0">
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border/60 px-4">
        <h2 className="text-base font-semibold tracking-[-0.01em] text-foreground">标签目录</h2>
      </div>
      <ScrollContainer className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        <div>
          <button
            type="button"
            onClick={() => onActiveGroupChange('spaces')}
            className={navItemClass(activeGroup === 'spaces')}
          >
            <span className="inline-flex min-w-0 items-center gap-2">
              <Shapes className="h-3.5 w-3.5 shrink-0 opacity-75" />
              <span className="truncate">空间</span>
            </span>
            <span className="text-xs tabular-nums opacity-65">{spaceCount}</span>
          </button>
        </div>

        <div className="space-y-0.5 border-t border-border/60 pt-3">
          <button
            type="button"
            onClick={() => onActiveGroupChange('all')}
            className={navItemClass(activeGroup === 'all')}
          >
            <span className="inline-flex min-w-0 items-center gap-2">
              <TagIcon className="h-3.5 w-3.5 shrink-0 opacity-75" />
              <span className="truncate">全部标签</span>
            </span>
            <span className="text-xs tabular-nums opacity-65">{ordinaryTagCount}</span>
          </button>
          <button
            type="button"
            onClick={() => onActiveGroupChange('uncategorized')}
            className={navItemClass(activeGroup === 'uncategorized')}
          >
            <span className="inline-flex min-w-0 items-center gap-2">
              <Hash className="h-3.5 w-3.5 shrink-0 opacity-75" />
              <span className="truncate">未分类</span>
            </span>
            <span className="text-xs tabular-nums opacity-65">{uncategorizedCount}</span>
          </button>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between px-2.5 py-1">
            <span className="text-[11.5px] font-semibold text-text-muted">分组</span>
            {canCreate && (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => setIsAddingGroup(true)}
                className="h-5 w-5 text-text-muted"
                aria-label="新建分组"
                title="新建分组"
              >
                <Plus className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>

          {isAddingGroup && (
            <InlineCategoryEditor
              placeholder="分组名称…"
              confirmLabel="确认创建分组"
              cancelLabel="取消创建分组"
              isBusy={isBusy}
              className="py-1"
              onConfirm={onCreateCategory}
              onCancel={() => setIsAddingGroup(false)}
            />
          )}

          <div className="space-y-0.5">
            {categories.map((category, index) => {
              const isActive = activeGroup === category.id;
              const isSystemGroup = category.name === '所属系统';
              const isEditing = editingCatId === category.id;
              const isMenuOpen = openMenuCatId === category.id;
              const CategoryIcon = getTagCategoryIcon(category.name) ?? Layers;
              const count = countsByCategory.get(category.id) ?? 0;

              if (isEditing) {
                return (
                  <InlineCategoryEditor
                    key={category.id}
                    initialValue={category.name}
                    confirmLabel="保存分组名称"
                    cancelLabel="取消重命名分组"
                    isBusy={isBusy}
                    className="py-0.5"
                    onConfirm={(name) => onRenameCategory(category.id, name)}
                    onCancel={() => setEditingCatId(null)}
                  />
                );
              }

              return (
                <div
                  key={category.id}
                  onClick={() => onActiveGroupChange(category.id)}
                  onDoubleClick={() => {
                    if (!canUpdate || isSystemGroup) return;
                    setEditingCatId(category.id);
                  }}
                  className={cn('group h-8', navItemClass(isActive))}
                >
                  <span className="inline-flex min-w-0 flex-1 items-center gap-2">
                    <CategoryIcon className="h-3.5 w-3.5 shrink-0 opacity-75" />
                    <span className="truncate">{category.name}</span>
                  </span>

                  <span
                    className={cn(
                      'text-xs tabular-nums opacity-65',
                      (canUpdate || canDelete) &&
                        (isMenuOpen ? 'hidden' : 'group-hover:hidden group-focus-within:hidden'),
                    )}
                  >
                    {count}
                  </span>

                  {(canUpdate || canDelete) && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className={cn(
                        'shrink-0 items-center',
                        isMenuOpen ? 'flex' : 'hidden group-hover:flex group-focus-within:flex',
                      )}
                    >
                      <DropdownMenu
                        open={isMenuOpen}
                        onOpenChange={(open) => setOpenMenuCatId(open ? category.id : null)}
                      >
                        <DropdownMenuTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            className="text-text-muted hover:bg-card/85 hover:text-foreground"
                            aria-label={`操作分组 ${category.name}`}
                          >
                            <MoreHorizontal className="h-3.5 w-3.5" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          align="end"
                          onCloseAutoFocus={(event) => {
                            if (suppressMenuFocusRestoreRef.current) {
                              event.preventDefault();
                              suppressMenuFocusRestoreRef.current = false;
                            }
                          }}
                          className="w-36"
                        >
                          {canUpdate && (
                            <DropdownMenuItem
                              disabled={isSystemGroup}
                              onSelect={() => {
                                suppressMenuFocusRestoreRef.current = true;
                                setEditingCatId(category.id);
                              }}
                            >
                              <Pencil className="text-text-muted" />
                              重命名
                            </DropdownMenuItem>
                          )}
                          {canUpdate && categories.length > 1 && (
                            <>
                              <DropdownMenuItem
                                disabled={index === 0 || isBusy}
                                onSelect={() => moveCategory(index, -1)}
                              >
                                <ArrowUp className="text-text-muted" />
                                上移
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                disabled={index === categories.length - 1 || isBusy}
                                onSelect={() => moveCategory(index, 1)}
                              >
                                <ArrowDown className="text-text-muted" />
                                下移
                              </DropdownMenuItem>
                            </>
                          )}
                          {canUpdate && canDelete && <DropdownMenuSeparator />}
                          {canDelete && (
                            <DropdownMenuItem
                              onSelect={() => onDeleteCategory(category)}
                              className="text-destructive focus:text-destructive"
                            >
                              <Trash2 />
                              删除分组
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </ScrollContainer>
    </aside>
  );
};
