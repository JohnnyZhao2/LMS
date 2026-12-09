import * as React from 'react';
import { Tag as TagIcon, X } from 'lucide-react';

import { SelectionIndicator } from '@/components/common/selection-indicator';
import { getTagCategoryIcon, groupTagsByCategory } from '@/components/tags/tag-category-meta';
import { cn } from '@/lib/utils';
import type { Tag } from '@/types/common';

interface TagFilterChipProps {
  name: string;
  active: boolean;
  disabled?: boolean;
  count?: number | null;
  accentColor?: string;
  onClick: () => void;
}

export const TagFilterChip: React.FC<TagFilterChipProps> = ({
  name,
  active,
  disabled = false,
  count,
  accentColor,
  onClick,
}) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className={cn(
      'inline-flex h-7 max-w-full items-center gap-1 rounded-[6px] px-2.5 text-[12px] font-medium whitespace-nowrap transition-colors duration-150',
      active
        ? 'cursor-pointer bg-white font-semibold text-foreground shadow-[0_1px_4px_rgba(15,23,42,0.08)]'
        : disabled
          ? 'cursor-not-allowed bg-black/[0.015] text-text-muted/35'
          : 'cursor-pointer bg-black/[0.03] text-text-muted hover:bg-black/[0.06] hover:text-gray-900',
    )}
  >
    <span className="truncate">{name}</span>
    {typeof count === 'number' && (
      <span
        style={active && accentColor ? { color: accentColor } : undefined}
        className={
          active
            ? 'shrink-0 text-[11px] font-semibold tabular-nums'
            : 'shrink-0 text-[11px] font-normal tabular-nums opacity-55'
        }
      >
        {count}
      </span>
    )}
  </button>
);

export const SpaceFilterPills: React.FC<{
  spaceTags: Tag[];
  selectedSpaceId?: number;
  onSelect: (spaceId: number | undefined) => void;
}> = ({ spaceTags, selectedSpaceId, onSelect }) => (
  <div className="flex flex-wrap gap-1.5">
    {[
      { id: undefined as number | undefined, name: '全部', color: 'var(--theme-primary)' },
      ...spaceTags.map((s) => ({
        id: s.id,
        name: s.name,
        color: s.color || 'var(--theme-primary)',
      })),
    ].map((space) => {
      const active = selectedSpaceId === space.id;
      return (
        <button
          key={space.id ?? 'all'}
          type="button"
          onClick={() => onSelect(space.id)}
          className={cn(
            'inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-[7px] border px-2 py-1 text-left text-[12px] transition-all',
            active
              ? 'border-black/[0.08] bg-white font-semibold text-foreground shadow-[0_2px_8px_rgba(15,23,42,0.08)]'
              : 'border-black/[0.04] bg-white/70 font-medium text-text-muted hover:border-black/[0.08] hover:bg-white hover:text-foreground',
          )}
        >
          <SelectionIndicator
            color={space.color}
            selected={active}
            size={12}
            className="shrink-0"
          />
          <span className="truncate">{space.name}</span>
        </button>
      );
    })}
  </div>
);

export const TagFilterSection: React.FC<{
  title: string;
  tags: Tag[];
  selectedTagIds: number[];
  onToggle: (tagId: number) => void;
  onClear?: () => void;
  grouped?: boolean;
}> = ({ title, tags, selectedTagIds, onToggle, onClear, grouped = false }) => {
  const groups = React.useMemo(
    () =>
      grouped && tags.some((t) => Boolean(t.category?.trim()))
        ? groupTagsByCategory(tags)
        : ([['', tags]] as Array<[string, Tag[]]>),
    [grouped, tags],
  );

  return (
    <div className="border-t border-black/[0.06] pt-4">
      <div className="mb-2.5 flex items-center justify-between">
        <span className="text-[11.5px] font-semibold text-text-muted">{title}</span>
        {onClear && selectedTagIds.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex cursor-pointer items-center gap-0.5 text-[11px] text-text-muted transition-colors hover:text-foreground"
          >
            <X className="h-3 w-3" />
            清空
          </button>
        )}
      </div>
      {tags.length === 0 ? (
        <div className="py-2 text-xs text-text-muted/70">暂无可用标签</div>
      ) : (
        <div className="space-y-3">
          {groups.map(([category, groupTags]) => {
            const GroupIcon = getTagCategoryIcon(category) ?? TagIcon;
            return (
              <div key={category || '__flat__'} className="space-y-1.5">
                {category && (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-text-muted">
                    <GroupIcon className="h-3 w-3 shrink-0 opacity-75" strokeWidth={1.8} />
                    {category}
                  </span>
                )}
                <div className="flex flex-wrap gap-1.5">
                  {groupTags.map((tag) => (
                    <TagFilterChip
                      key={tag.id}
                      name={tag.name}
                      active={selectedTagIds.includes(tag.id)}
                      onClick={() => onToggle(tag.id)}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
