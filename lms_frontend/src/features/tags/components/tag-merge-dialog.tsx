import * as React from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ListTag } from '@/components/ui/list-tag';
import type { Tag, TagCategory, TagType } from '@/types/common';

import { TagCategorySelect } from './tag-form-dialog';

interface TagMergeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tagType: TagType;
  selectedTags: Tag[];
  categories: TagCategory[];
  isSubmitting?: boolean;
  onConfirm: (payload: { mergedName: string; categoryId: number | null }) => Promise<void> | void;
}

const TagMergeDialogBody: React.FC<Omit<TagMergeDialogProps, 'open'>> = ({
  onOpenChange,
  tagType,
  selectedTags,
  categories,
  isSubmitting = false,
  onConfirm,
}) => {
  const defaultCategoryId =
    selectedTags.find((tag) => Boolean(tag.category?.id))?.category?.id ?? null;
  const [mergedName, setMergedName] = React.useState('');
  const [mergedCategoryId, setMergedCategoryId] = React.useState<number | null>(defaultCategoryId);

  const canSubmit = selectedTags.length >= 2 && Boolean(mergedName.trim()) && !isSubmitting;
  const submit = () => {
    if (!canSubmit) return;
    void onConfirm({ mergedName: mergedName.trim(), categoryId: mergedCategoryId });
  };

  return (
    <DialogContent className="max-w-[540px]">
      <DialogHeader>
        <DialogTitle>{tagType === 'SPACE' ? '合并这组空间' : '合并这组标签'}</DialogTitle>
        <DialogDescription>
          已选 {selectedTags.length} 个{tagType === 'SPACE' ? '空间' : '普通标签'}
          ，输入一个统一名称后，系统会把引用关系收束到同一个标签上。
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-5 pt-1">
        <div className="space-y-2">
          <Label className="block text-xs font-medium text-text-muted">已选标签</Label>
          <div className="flex flex-wrap gap-2">
            {selectedTags.map((tag) => (
              <ListTag key={tag.id} size="md">
                {tag.name}
              </ListTag>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="merge-tag-name" className="block text-xs font-medium text-text-muted">
            合并后名称
          </Label>
          <Input
            id="merge-tag-name"
            value={mergedName}
            onChange={(event) => setMergedName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && canSubmit) {
                event.preventDefault();
                submit();
              }
            }}
            placeholder="输入合并后的标签名"
            className="h-11 bg-card px-3.5 text-sm font-medium"
            autoFocus
          />
          <p className="text-xs leading-5 text-text-muted">
            合并后只保留一个标签实体，其他已选标签会被移除，知识和题目的引用关系会自动迁移。
          </p>
        </div>

        {tagType === 'TAG' && (
          <TagCategorySelect
            label="合并后分组"
            placeholder="选择合并后的分组"
            value={mergedCategoryId}
            onChange={setMergedCategoryId}
            categories={categories}
          />
        )}
      </div>

      <DialogFooter className="mt-2 gap-2 border-t border-border/70 pt-4 sm:space-x-0">
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          取消
        </Button>
        <Button onClick={submit} disabled={!canSubmit}>
          {isSubmitting ? '合并中...' : '确认合并'}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
};

export const TagMergeDialog: React.FC<TagMergeDialogProps> = ({
  open,
  onOpenChange,
  tagType,
  selectedTags,
  categories,
  isSubmitting = false,
  onConfirm,
}) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <TagMergeDialogBody
      key={`${tagType}:${selectedTags.map((t) => t.id).join(',')}`}
      onOpenChange={onOpenChange}
      tagType={tagType}
      selectedTags={selectedTags}
      categories={categories}
      isSubmitting={isSubmitting}
      onConfirm={onConfirm}
    />
  </Dialog>
);
