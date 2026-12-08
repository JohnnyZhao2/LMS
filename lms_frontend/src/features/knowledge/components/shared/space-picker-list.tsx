import * as React from 'react';

import { SelectionIndicator } from '@/components/common/selection-indicator';
import { cn } from '@/lib/utils';
import type { SimpleTag } from '@/types/common';

interface SpacePickerListProps {
  spaces: SimpleTag[];
  selectedSpaceId?: number | null;
  showUnassign?: boolean;
  disabled?: boolean;
  onSelect: (spaceId: number | null) => void | Promise<void>;
}

export const SpacePickerList: React.FC<SpacePickerListProps> = ({
  spaces,
  selectedSpaceId,
  showUnassign = false,
  disabled = false,
  onSelect,
}) => (
  <div className="max-h-56 overflow-y-auto">
    {spaces.map((space) => {
      const isSelected = selectedSpaceId === space.id;
      return (
        <button
          key={space.id}
          type="button"
          disabled={disabled}
          onClick={() => void onSelect(space.id)}
          className={cn(
            'flex w-full cursor-pointer items-center gap-2.5 px-4 py-2.5 text-left text-[13.5px] text-[#333] transition-colors hover:bg-[#f5f7fa] disabled:opacity-50',
            isSelected && 'bg-[#f0f4ff]',
          )}
        >
          <SelectionIndicator
            color={space.color || 'var(--theme-primary)'}
            selected={isSelected}
            size={14}
            dotSize={5}
          />
          <span className="truncate">{space.name}</span>
        </button>
      );
    })}
    {showUnassign && (
      <button
        type="button"
        disabled={disabled}
        onClick={() => void onSelect(null)}
        className="flex w-full cursor-pointer items-center gap-2.5 border-t border-border/50 px-4 py-2.5 text-left text-[13.5px] text-text-muted transition-colors hover:bg-[#f5f7fa] hover:text-foreground disabled:opacity-50"
      >
        <span className="inline-block h-[14px] w-[14px] shrink-0 rounded-full border-2 border-border" />
        <span>取消空间</span>
      </button>
    )}
  </div>
);
