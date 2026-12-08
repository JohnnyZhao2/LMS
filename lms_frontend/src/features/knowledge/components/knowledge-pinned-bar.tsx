import * as React from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronUp, Pin, PinOff, Trash2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Tooltip } from '@/components/ui/tooltip';
import { plain, sanitizeStepsHtml } from '@/lib/knowledge-content';
import { cn } from '@/lib/utils';
import type { KnowledgeListItem } from '@/types/knowledge';

const PINNED_COLLAPSE_STORAGE_KEY = 'lms:knowledge-pinned-collapsed';

const MENU_ITEM_CLASS =
  'flex w-full cursor-pointer items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[13.5px] font-medium text-foreground transition-colors hover:bg-[#f1f4f9]';

import { setCleanDragImage } from '@/features/knowledge/utils/drag-image';

export const KnowledgePinnedBar: React.FC<{
  items: KnowledgeListItem[];
  canManage: boolean;
  draggingItem: KnowledgeListItem | null;
  onOpen: (id: number) => void;
  onPin: (item: KnowledgeListItem) => void;
  onUnpin: (item: KnowledgeListItem) => void;
  onContextMenuCard: (event: React.MouseEvent, item: KnowledgeListItem) => void;
}> = ({ items, canManage, draggingItem, onOpen, onPin, onUnpin, onContextMenuCard }) => {
  const barRef = React.useRef<HTMLDivElement | null>(null);
  const [isDragOver, setIsDragOver] = React.useState(false);
  const [draggingPinnedId, setDraggingPinnedId] = React.useState<number | null>(null);
  const [collapsed, setCollapsed] = React.useState(() => {
    try {
      return window.localStorage.getItem(PINNED_COLLAPSE_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const toggleCollapsed = () =>
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(PINNED_COLLAPSE_STORAGE_KEY, next ? '1' : '0');
      } catch {
        /* ignore */
      }
      return next;
    });

  const isDraggingUnpinned = Boolean(
    canManage && draggingItem && !items.some((i) => i.id === draggingItem.id),
  );
  const dragOverActive = isDragOver && isDraggingUnpinned;

  if (items.length === 0 && !isDraggingUnpinned) return null;

  const showCompact = collapsed && items.length > 0 && !isDraggingUnpinned;

  return (
    <div
      ref={barRef}
      onDragOver={(e) => {
        if (!isDraggingUnpinned) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (!isDragOver) setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        if (!barRef.current?.contains(e.relatedTarget as Node | null)) setIsDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        if (isDraggingUnpinned && draggingItem) onPin(draggingItem);
      }}
      className={cn(
        'relative flex w-full shrink-0 items-center overflow-hidden rounded-[10px] bg-black/[0.045] transition-colors duration-200',
        showCompact ? 'min-h-[42px] px-3.5 py-2' : 'min-h-[164px]',
        dragOverActive && 'bg-black/[0.075] ring-1 ring-black/15',
      )}
    >
      {showCompact ? (
        <>
          <span className="mr-2.5 inline-flex shrink-0 items-center gap-1.5 text-[12px] font-medium text-text-muted">
            <Pin className="h-3.5 w-3.5" strokeWidth={1.8} />
            <span>置顶</span>
            <span className="tabular-nums opacity-70">{items.length}</span>
          </span>
          <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {items.map((item) => (
              <Tooltip key={item.id} title={item.title || undefined} side="bottom">
                <button
                  type="button"
                  onClick={() => onOpen(item.id)}
                  onContextMenu={(e) => onContextMenuCard(e, item)}
                  className="max-w-[200px] shrink-0 cursor-pointer truncate rounded-[6px] bg-white px-2.5 py-1 text-[12px] font-medium text-[#1a1a1a] [box-shadow:0_1px_2px_rgba(0,0,0,0.05)] transition-shadow hover:[box-shadow:0_2px_6px_rgba(0,0,0,0.1)]"
                >
                  {item.title || '未命名知识'}
                </button>
              </Tooltip>
            ))}
          </div>
          <Tooltip title="展开置顶栏">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={toggleCollapsed}
              aria-label="展开置顶栏"
              className="ml-2 inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-text-muted transition-colors hover:bg-black/[0.06] hover:text-foreground"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </Button>
          </Tooltip>
        </>
      ) : (
        <>
          <div className="flex min-w-0 flex-1 items-stretch gap-3 overflow-x-auto overflow-y-hidden px-4 py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {items.map((item) => {
              const previewText = plain(sanitizeStepsHtml(item.content_preview || ''));
              return (
                <div
                  key={item.id}
                  draggable={canManage}
                  onDragStart={(e) => {
                    if (!canManage) return;
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/lms-pinned-id', String(item.id));
                    setCleanDragImage(e);
                    setDraggingPinnedId(item.id);
                  }}
                  onDragEnd={(e) => {
                    setDraggingPinnedId(null);
                    const rect = barRef.current?.getBoundingClientRect();
                    if (!rect || (e.clientX === 0 && e.clientY === 0)) return;
                    if (
                      e.clientX < rect.left ||
                      e.clientX > rect.right ||
                      e.clientY < rect.top ||
                      e.clientY > rect.bottom
                    ) {
                      onUnpin(item);
                    }
                  }}
                  onClick={() => onOpen(item.id)}
                  onContextMenu={(e) => onContextMenuCard(e, item)}
                  className={cn(
                    'flex h-[132px] w-[132px] shrink-0 cursor-pointer flex-col overflow-hidden rounded-[7px] bg-white p-3 text-left [box-shadow:0_2px_6px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)] transition-[box-shadow,opacity,transform] duration-200 hover:[box-shadow:0_8px_16px_rgba(0,0,0,0.12),4px_8px_14px_rgba(0,0,0,0.08)]',
                    draggingPinnedId === item.id && 'scale-95 opacity-45',
                  )}
                >
                  {item.title && (
                    <Tooltip title={item.title} side="bottom">
                      <div className="line-clamp-2 text-[13px] leading-[1.35] font-semibold text-[#1a1a1a]">
                        {item.title}
                      </div>
                    </Tooltip>
                  )}
                  {previewText ? (
                    <div className="mt-1.5 line-clamp-4 text-[11.5px] leading-[1.45] text-[#666]">
                      {previewText}
                    </div>
                  ) : !item.title ? (
                    <div className="text-[12px] text-text-muted/60">未命名知识</div>
                  ) : null}
                </div>
              );
            })}

            {isDraggingUnpinned && (
              <div
                className={cn(
                  'flex h-[132px] w-[132px] shrink-0 flex-col items-center justify-center rounded-[7px] border-2 border-dashed px-3 text-center text-[12.5px] leading-snug font-medium transition-colors duration-150',
                  dragOverActive
                    ? 'border-gray-400 bg-white/75 text-gray-700'
                    : 'border-gray-300 bg-white/40 text-gray-400',
                )}
              >
                <span>松手置顶</span>
                <span className="mt-0.5 text-[11px] font-normal opacity-80">放进置顶栏</span>
              </div>
            )}
          </div>

          {items.length > 0 && !isDraggingUnpinned && (
            <Tooltip title="收起置顶栏">
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={toggleCollapsed}
                aria-label="收起置顶栏"
                className="absolute top-2.5 right-2.5 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[6px] text-text-muted/70 transition-colors hover:bg-black/[0.06] hover:text-foreground"
              >
                <ChevronUp className="h-3.5 w-3.5" />
              </Button>
            </Tooltip>
          )}
        </>
      )}
    </div>
  );
};

export interface KnowledgeContextMenuState {
  item: KnowledgeListItem;
  x: number;
  y: number;
}

export const KnowledgeCardContextMenu: React.FC<{
  menu: KnowledgeContextMenuState | null;
  canUpdate: boolean;
  canDelete: boolean;
  onClose: () => void;
  onTogglePin: (item: KnowledgeListItem) => void;
  onDelete: (id: number) => void;
}> = ({ menu, canUpdate, canDelete, onClose, onTogglePin, onDelete }) => {
  const menuRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!menu) return;
    const onOutside = (e: Event) => {
      if (!menuRef.current?.contains(e.target as Node | null)) onClose();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('pointerdown', onOutside, true);
    window.addEventListener('scroll', onOutside, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onOutside, true);
      window.removeEventListener('scroll', onOutside, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menu, onClose]);

  if (!menu || (!canUpdate && !canDelete)) return null;

  const left = Math.min(menu.x, Math.max(8, window.innerWidth - 196));
  const top = Math.min(menu.y, Math.max(8, window.innerHeight - 120));
  const isPinned = Boolean(menu.item.is_pinned);
  const actions = [
    ...(canUpdate
      ? [
          {
            key: 'pin',
            icon: isPinned ? PinOff : Pin,
            label: isPinned ? '取消置顶' : '置顶知识',
            onClick: () => {
              onTogglePin(menu.item);
              onClose();
            },
          },
        ]
      : []),
    ...(canDelete
      ? [
          {
            key: 'delete',
            icon: Trash2,
            label: '删除知识',
            danger: true,
            onClick: () => {
              onDelete(menu.item.id);
              onClose();
            },
          },
        ]
      : []),
  ];

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      onContextMenu={(e) => e.preventDefault()}
      style={{ left, top, width: 188 }}
      className="fixed z-50 overflow-hidden rounded-[12px] bg-white p-1.5 shadow-[0_12px_36px_rgba(15,23,42,0.16),0_2px_8px_rgba(15,23,42,0.06)] ring-1 ring-black/[0.04]"
    >
      {actions.map(({ key, icon: Icon, label, danger, onClick }) => (
        <button
          key={key}
          type="button"
          role="menuitem"
          onClick={onClick}
          className={cn(MENU_ITEM_CLASS, danger && 'text-destructive hover:bg-destructive/8')}
        >
          <Icon className={cn('h-4 w-4', !danger && 'text-foreground/70')} strokeWidth={1.8} />
          <span>{label}</span>
        </button>
      ))}
    </div>,
    document.body,
  );
};
