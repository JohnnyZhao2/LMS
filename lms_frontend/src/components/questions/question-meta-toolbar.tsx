import React from 'react';

import { useTags } from '@/api/tags';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { TagInput } from '@/components/tags/tag-input';
import {
  getQuestionTypePresentation,
  QUESTION_TYPE_CONFIG,
  QUESTION_TYPE_PICKER_OPTIONS,
} from '@/config/questions';
import { CompactNumberInput } from '@/components/ui/compact-number-input';
import { cn } from '@/lib/utils';
import type { QuestionType, SimpleTag, Tag } from '@/types/common';

type MetaSpaceTag = Pick<SimpleTag, 'id' | 'name' | 'color'>;

const getSpaceAccentColor = (space?: MetaSpaceTag | null) => space?.color || 'var(--theme-primary)';
const EMPTY_SPACE_ACCENT_COLOR = 'color-mix(in oklab, var(--color-text-muted) 36%, white)';

const TypeItem: React.FC<{ type: QuestionType }> = ({ type }) => {
  const { icon: Icon, label, color } = getQuestionTypePresentation(type);

  return (
    <span className="flex min-w-0 items-center gap-2">
      <span className={cn('inline-flex h-4 w-4 shrink-0 items-center justify-center', color)}>
        <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
      </span>
      <span className="truncate text-[12px] font-medium text-foreground/90">{label}</span>
    </span>
  );
};

const SpaceItem: React.FC<{ space?: MetaSpaceTag | null }> = ({ space }) => (
  <span className="flex min-w-0 items-center gap-2">
    <span
      className="inline-flex h-2 w-2 shrink-0 rounded-full"
      style={{ backgroundColor: space ? getSpaceAccentColor(space) : EMPTY_SPACE_ACCENT_COLOR }}
      aria-hidden="true"
    />
    <span className="truncate text-[12px] font-medium text-foreground/90">
      {space ? space.name : '未设置空间'}
    </span>
  </span>
);

interface QuestionMetaToolbarProps {
  questionType: QuestionType;
  staticType?: boolean;
  onQuestionTypeChange: (value: QuestionType) => void;
  score: string;
  onScoreChange: (value: string) => void;
  showScore?: boolean;
  spaceTags?: Tag[];
  spaceTagId?: number | null;
  onSpaceTagIdChange: (value: number | null) => void;
  selectedTagIds: number[];
  onTagAdd: (tag: { id: number; name: string }) => void;
  onTagRemove: (tagId: number) => void;
}

export const QuestionMetaToolbar: React.FC<QuestionMetaToolbarProps> = ({
  questionType,
  staticType = false,
  onQuestionTypeChange,
  score,
  onScoreChange,
  showScore = false,
  spaceTags,
  spaceTagId,
  onSpaceTagIdChange,
  selectedTagIds,
  onTagAdd,
  onTagRemove,
}) => {
  const [tagPopoverOpen, setTagPopoverOpen] = React.useState(false);
  const { data: allTags = [] } = useTags({ tag_type: 'TAG' });
  const currentSpace = spaceTags?.find((item) => item.id === spaceTagId) ?? null;

  const tagNameMap = React.useMemo(() => {
    const map = new Map<number, string>();
    allTags.forEach((tag) => map.set(tag.id, tag.name));
    return map;
  }, [allTags]);

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1.5">
      {!staticType ? (
        <Select
          value={questionType}
          onValueChange={(value) => onQuestionTypeChange(value as QuestionType)}
        >
          <SelectTrigger className="h-auto w-auto gap-1 rounded-[4px] border-0 bg-muted/70 px-1.5 py-0.5 text-[11.5px] font-medium text-foreground/80 shadow-none hover:bg-muted focus:ring-0 [&_svg]:h-3 [&_svg]:w-3 [&_svg]:opacity-60">
            <SelectValue>
              <span>{QUESTION_TYPE_CONFIG[questionType].label}</span>
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {QUESTION_TYPE_PICKER_OPTIONS.map(({ value }) => (
              <SelectItem key={value} value={value}>
                <TypeItem type={value} />
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <span className="inline-flex items-center rounded-[4px] bg-muted/70 px-1.5 py-0.5 text-[11.5px] font-medium text-foreground/80">
          {QUESTION_TYPE_CONFIG[questionType].label}
        </span>
      )}

      <Select
        value={spaceTagId == null ? '__none__' : String(spaceTagId)}
        onValueChange={(value) => onSpaceTagIdChange(value === '__none__' ? null : Number(value))}
      >
        <SelectTrigger className="-mx-1 h-auto w-auto gap-1 rounded-md border-0 bg-transparent px-1 py-0.5 text-xs text-text-muted shadow-none hover:bg-muted/60 hover:text-foreground focus:ring-0 [&_svg]:h-3 [&_svg]:w-3 [&_svg]:opacity-50">
          <SelectValue>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{
                  backgroundColor: currentSpace
                    ? getSpaceAccentColor(currentSpace)
                    : EMPTY_SPACE_ACCENT_COLOR,
                }}
                aria-hidden="true"
              />
              <span className="truncate">{currentSpace?.name ?? '未设空间'}</span>
            </span>
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__none__">
            <SpaceItem />
          </SelectItem>
          {spaceTags?.map((item) => (
            <SelectItem key={item.id} value={item.id.toString()}>
              <SpaceItem space={item} />
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Popover open={tagPopoverOpen} onOpenChange={setTagPopoverOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className={cn(
              '-mx-1 inline-flex cursor-pointer flex-wrap items-center gap-x-2.5 gap-y-0.5 rounded-md px-1 py-0.5 text-xs text-text-muted/80 transition-colors hover:bg-muted/60 hover:text-foreground',
              tagPopoverOpen && 'bg-muted/60 text-foreground',
            )}
          >
            {selectedTagIds.length > 0 ? (
              selectedTagIds.map((id) => <span key={id}>#{tagNameMap.get(id) ?? id}</span>)
            ) : (
              <span>+ 标签</span>
            )}
          </button>
        </PopoverTrigger>
        <PopoverContent
          side="bottom"
          align="start"
          sideOffset={8}
          className="w-[340px] rounded-[12px] border border-border bg-white p-3.5 text-foreground shadow-[0_12px_32px_rgba(15,23,42,0.12)]"
        >
          <TagInput
            selectedTags={selectedTagIds.map((id) => ({ id }))}
            onAdd={onTagAdd}
            onRemove={onTagRemove}
          />
        </PopoverContent>
      </Popover>

      {showScore ? (
        <CompactNumberInput
          mode="integer"
          value={score}
          onChange={onScoreChange}
          min={0}
          max={100}
          step={1}
          unit="分"
          inputWidthClassName="w-8"
          inputClassName="text-xs text-foreground"
          className="ml-auto h-6 rounded-md border-0 bg-muted/55 px-2 text-xs"
        />
      ) : null}
    </div>
  );
};
