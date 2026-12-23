import * as React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Pencil, Trash2 } from 'lucide-react';

import { SelectionIndicator } from '@/components/common/selection-indicator';
import { Button } from '@/components/ui/button';
import { SUBTLE_SURFACE_HOVER_CLASSNAME } from '@/components/ui/interactive-styles';
import { cn } from '@/lib/utils';
import type { Tag } from '@/types/common';

export interface TagGridCellProps {
  tag: Tag;
  isSpace: boolean;
  isSelected: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  dragDisabled?: boolean;
  isOverlay?: boolean;
  onToggleSelect: (tagId: number) => void;
  onEdit: (tag: Tag) => void;
  onDelete: (tag: Tag) => void;
}

export const TagGridCell: React.FC<
  TagGridCellProps & {
    cellRef?: (node: HTMLDivElement | null) => void;
    style?: React.CSSProperties;
    dragProps?: React.HTMLAttributes<HTMLElement>;
    isDragging?: boolean;
  }
> = ({
  tag,
  isSpace,
  isSelected,
  canUpdate,
  canDelete,
  dragDisabled = true,
  isOverlay = false,
  onToggleSelect,
  onEdit,
  onDelete,
  cellRef,
  style,
  dragProps,
  isDragging = false,
}) => (
  <div
    ref={cellRef}
    onClick={() => {
      if (canUpdate) onToggleSelect(tag.id);
    }}
    aria-pressed={canUpdate && !isOverlay ? isSelected : undefined}
    style={style}
    className={cn(
      'group flex h-9 items-center justify-between gap-2 rounded-lg border px-3 transition-all will-change-transform',
      !dragDisabled && !isOverlay
        ? 'cursor-grab active:cursor-grabbing'
        : canUpdate
          ? 'cursor-pointer'
          : 'cursor-default',
      isSelected
        ? 'border-primary bg-interaction-surface-strong'
        : cn('border-border/50 bg-canvas hover:shadow-surface', SUBTLE_SURFACE_HOVER_CLASSNAME),
      isDragging && !isOverlay && 'opacity-0',
      isOverlay && 'border-border bg-card shadow-elevated',
    )}
    {...dragProps}
  >
    <div className="flex min-w-0 flex-1 items-center gap-2">
      {isSpace && (
        <SelectionIndicator
          color={tag.color || 'var(--theme-primary)'}
          selected={isSelected}
          size={12}
        />
      )}
      <span
        className={cn(
          'truncate text-[13px] font-medium',
          isSelected ? 'text-primary' : 'text-foreground',
        )}
      >
        {tag.name}
      </span>
    </div>

    <div className="flex shrink-0 items-center">
      <span
        className={cn(
          'text-xs tabular-nums',
          isSelected ? 'text-primary/75' : 'text-text-muted/75',
          (canUpdate || canDelete) && !isOverlay && 'group-hover:hidden group-focus-within:hidden',
        )}
      >
        {tag.usage_count ?? 0}
      </span>
      {(canUpdate || canDelete) && !isOverlay && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="hidden items-center gap-0.5 group-hover:flex group-focus-within:flex"
        >
          {canUpdate && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => onEdit(tag)}
              className="text-text-muted hover:text-foreground"
              aria-label={`编辑${isSpace ? '空间' : '标签'} ${tag.name}`}
            >
              <Pencil className="h-3 w-3" />
            </Button>
          )}
          {canDelete && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => onDelete(tag)}
              className="text-text-muted hover:bg-destructive/10 hover:text-destructive"
              aria-label={`删除${isSpace ? '空间' : '标签'} ${tag.name}`}
            >
              <Trash2 className="h-3 w-3" />
            </Button>
          )}
        </div>
      )}
    </div>
  </div>
);

export const SortableSpaceCell: React.FC<TagGridCellProps> = (props) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: String(props.tag.id),
    disabled: props.dragDisabled || props.isOverlay,
  });

  return (
    <TagGridCell
      {...props}
      cellRef={setNodeRef}
      style={{
        transform: props.isOverlay ? undefined : CSS.Transform.toString(transform),
        transition: props.isOverlay ? undefined : transition,
      }}
      dragProps={
        props.dragDisabled || props.isOverlay ? undefined : { ...attributes, ...listeners }
      }
      isDragging={isDragging}
    />
  );
};
