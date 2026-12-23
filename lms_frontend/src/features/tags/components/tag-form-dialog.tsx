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
import {
  SpaceColorRingPicker,
  SPACE_THEME_COLORS,
} from '@/components/common/space-color-ring-picker';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import type { Tag, TagCategory, TagType } from '@/types/common';

interface TagFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'create' | 'edit';
  initialTagType: TagType;
  categories?: TagCategory[];
  defaultCategoryId?: number | null;
  tag?: Tag | null;
  onSubmit: (payload: {
    name: string;
    tag_type: TagType;
    color?: string;
    category_id?: number | null;
  }) => Promise<void> | void;
  isSubmitting?: boolean;
}

export const TagCategorySelect: React.FC<{
  label: string;
  placeholder: string;
  value: number | null;
  onChange: (value: number | null) => void;
  categories: TagCategory[];
}> = ({ label, placeholder, value, onChange, categories }) => (
  <div className="space-y-2">
    <Label className="block text-xs font-medium text-text-muted">{label}</Label>
    <Select
      value={value === null ? '__none__' : String(value)}
      onValueChange={(next) => onChange(next === '__none__' ? null : Number(next))}
    >
      <SelectTrigger className="h-11 bg-card px-3.5 text-sm font-medium [&>span]:text-left">
        <SelectValue placeholder={placeholder} className="text-left" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="__none__">未分类</SelectItem>
        {categories.map((cat) => (
          <SelectItem key={cat.id} value={String(cat.id)}>
            {cat.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  </div>
);

interface TagFormDialogBodyProps {
  onOpenChange: (open: boolean) => void;
  mode: 'create' | 'edit';
  initialTagType: TagType;
  categories: TagCategory[];
  initialCatId: number | null;
  tag?: Tag | null;
  onSubmit: TagFormDialogProps['onSubmit'];
  isSubmitting: boolean;
}

const TagFormDialogBody: React.FC<TagFormDialogBodyProps> = ({
  onOpenChange,
  mode,
  initialTagType,
  categories,
  initialCatId,
  tag,
  onSubmit,
  isSubmitting,
}) => {
  const [name, setName] = React.useState(tag?.name ?? '');
  const [tagType, setTagType] = React.useState<TagType>(tag?.tag_type ?? initialTagType);
  const [color, setColor] = React.useState<string>(tag?.color ?? SPACE_THEME_COLORS[0]);
  const [categoryId, setCategoryId] = React.useState<number | null>(initialCatId);

  const handleSubmit = async () => {
    await onSubmit({
      name: name.trim(),
      tag_type: tagType,
      color: tagType === 'SPACE' ? color : undefined,
      category_id: tagType === 'TAG' ? categoryId : null,
    });
  };

  const isSpaceTag = tagType === 'SPACE';
  const dialogTitle =
    mode === 'create'
      ? isSpaceTag
        ? '新建空间'
        : '新建标签'
      : isSpaceTag
        ? '编辑空间'
        : '编辑标签';
  const dialogDescription = isSpaceTag
    ? '用于知识与题目的单选空间归类。'
    : '知识与题目通用的多选标签。';

  return (
    <DialogContent className={cn(isSpaceTag ? 'max-w-[500px]' : 'max-w-[540px]')}>
      <DialogHeader>
        <DialogTitle>{dialogTitle}</DialogTitle>
        <DialogDescription>{dialogDescription}</DialogDescription>
      </DialogHeader>

      <div className="space-y-4 pt-1">
        <div
          className={cn(
            'grid gap-4',
            isSpaceTag ? 'md:grid-cols-2' : 'md:grid-cols-[180px_minmax(0,1fr)]',
          )}
        >
          <div className="space-y-2">
            <Label className="block text-xs font-medium text-text-muted">标签类型</Label>
            <Select value={tagType} onValueChange={(value) => setTagType(value as TagType)}>
              <SelectTrigger className="h-11 bg-card px-3.5 text-sm font-medium [&>span]:text-left">
                <SelectValue placeholder="选择标签类型" className="text-left" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="SPACE">空间</SelectItem>
                <SelectItem value="TAG">普通标签</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="tag-name" className="block text-xs font-medium text-text-muted">
              名称
            </Label>
            <Input
              id="tag-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && name.trim() && !isSubmitting) {
                  event.preventDefault();
                  void handleSubmit();
                }
              }}
              placeholder={isSpaceTag ? '例如：风控空间' : '例如：高频考点'}
              className="h-11 bg-card px-3.5 text-sm font-medium"
            />
          </div>
        </div>

        {isSpaceTag ? (
          <div className="space-y-2">
            <Label className="block text-center text-xs font-medium text-text-muted">颜色</Label>
            <div className="flex justify-center rounded-xl border border-border/80 bg-muted/30 px-4 py-4">
              <SpaceColorRingPicker value={color} onChange={setColor} size="sm" />
            </div>
          </div>
        ) : (
          <TagCategorySelect
            label="所属分组"
            placeholder="选择所属分组（可选）"
            value={categoryId}
            onChange={setCategoryId}
            categories={categories}
          />
        )}
      </div>

      <DialogFooter className="mt-2 gap-2 border-t border-border/70 pt-4 sm:space-x-0">
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          取消
        </Button>
        <Button onClick={() => void handleSubmit()} disabled={isSubmitting || !name.trim()}>
          {isSubmitting ? '处理中...' : mode === 'create' ? '创建' : '保存'}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
};

export const TagFormDialog: React.FC<TagFormDialogProps> = ({
  open,
  onOpenChange,
  mode,
  initialTagType,
  categories = [],
  defaultCategoryId = null,
  tag,
  onSubmit,
  isSubmitting = false,
}) => {
  const initialCatId = tag ? (tag.category?.id ?? null) : defaultCategoryId;
  const formKey = `${mode}:${tag?.id ?? ''}:${tag?.tag_type ?? initialTagType}:${tag?.name ?? ''}:${tag?.color ?? ''}:${initialCatId ?? ''}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <TagFormDialogBody
        key={formKey}
        onOpenChange={onOpenChange}
        mode={mode}
        initialTagType={initialTagType}
        categories={categories}
        initialCatId={initialCatId}
        tag={tag}
        onSubmit={onSubmit}
        isSubmitting={isSubmitting}
      />
    </Dialog>
  );
};
