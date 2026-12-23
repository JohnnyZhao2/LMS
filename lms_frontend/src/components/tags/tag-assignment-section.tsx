import * as React from 'react';
import { Plus, X } from 'lucide-react';

import {
  getCategorySortKey,
  getTagCategoryIcon,
  getTagCategoryName,
} from '@/components/tags/tag-category-meta';
import { TagInput } from '@/components/tags/tag-input';
import { cn } from '@/lib/utils';
import type { SimpleTag, TagCategory } from '@/types/common';

export interface TagChipItem {
  id: number;
  name?: string;
  category?: TagCategory | null;
}

interface TagAssignmentSectionProps {
  title?: string;
  canEdit?: boolean;
  selectedTags: TagChipItem[];
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  onAdd: (tag: SimpleTag) => void;
  onRemove: (tagId: number) => void;
  className?: string;
  labelClassName?: string;
  headerClassName?: string;
  addButtonClassName?: string;
  tagsWrapClassName?: string;
  tagClassName?: string;
}

export const TagAssignmentSection: React.FC<TagAssignmentSectionProps> = ({
  title = '标签',
  canEdit = true,
  selectedTags,
  expanded,
  onExpandedChange,
  onAdd,
  onRemove,
  className = 'mb-[18px]',
  labelClassName = 'text-[10px] font-bold uppercase tracking-[0.1em] text-[#a0a8b0]',
  headerClassName = 'mb-[10px] flex items-center justify-between gap-3',
  addButtonClassName = 'inline-flex h-[30px] w-[30px] shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-[#a0a8b0] transition hover:bg-white/30 hover:text-[#526277]',
  tagsWrapClassName = 'flex flex-wrap items-center gap-[7px]',
  tagClassName = 'inline-flex items-center gap-[5px] rounded-[100px] bg-[#e0e3e8] px-[11px] py-1 text-[12px] text-[#555]',
}) => {
  const sortedTags = React.useMemo(
    () =>
      [...selectedTags].sort(
        (a, b) => getCategorySortKey(a.category) - getCategorySortKey(b.category),
      ),
    [selectedTags],
  );

  return (
    <div className={className}>
      <div className={headerClassName}>
        <p className={labelClassName}>{title}</p>
        {canEdit && !expanded && (
          <button
            type="button"
            onClick={() => onExpandedChange(true)}
            className={addButtonClassName}
            aria-label={`添加${title}`}
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {canEdit && expanded && (
        <div className="mb-2">
          <TagInput
            selectedTags={selectedTags}
            onAdd={onAdd}
            onRemove={onRemove}
            hideChips
            onDismiss={() => onExpandedChange(false)}
          />
        </div>
      )}

      {sortedTags.length > 0 && (
        <div className={cn(tagsWrapClassName, 'pt-1.5 pr-2')}>
          {sortedTags.map((tag) => {
            const tagName = (tag.name ?? `#${tag.id}`).trim();
            const categoryName = getTagCategoryName(tag.category);
            const Icon = getTagCategoryIcon(categoryName);
            return (
              <span
                key={tag.id}
                title={categoryName ? `${categoryName}：${tagName}` : tagName}
                className={cn(
                  'group/tag relative transition-all duration-150',
                  tagClassName,
                  canEdit &&
                    'hover:bg-white hover:text-[#334155] hover:shadow-[0_2px_8px_rgba(15,23,42,0.08)]',
                )}
              >
                <span className="inline-flex max-w-full items-center gap-[6px]">
                  {Icon && (
                    <Icon className="h-[13px] w-[13px] shrink-0 text-[#7a8797]" strokeWidth={1.8} />
                  )}
                  <span className="truncate">{tagName}</span>
                </span>
                {canEdit && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemove(tag.id);
                    }}
                    aria-label={`移除${tagName}`}
                    className="pointer-events-none absolute -top-1.5 -right-1.5 z-10 flex h-[19px] w-[19px] scale-90 cursor-pointer items-center justify-center rounded-full border border-[#ff5a26] bg-white p-0 text-[#ff5a26] opacity-0 shadow-[0_1px_4px_rgba(15,23,42,0.14)] transition-all duration-150 group-hover/tag:pointer-events-auto group-hover/tag:scale-100 group-hover/tag:opacity-100 hover:bg-[#ff5a26] hover:text-white"
                  >
                    <X className="h-[11px] w-[11px]" strokeWidth={2.4} />
                  </button>
                )}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
};
