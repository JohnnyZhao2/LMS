import * as React from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
import { SUBTLE_SURFACE_HOVER_CLASSNAME } from '@/components/ui/interactive-styles';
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
import type { Tag, TagType } from '@/types/common';

interface TagFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'create' | 'edit';
  initialTagType: TagType;
  tag?: Tag | null;
  onSubmit: (payload: {
    name: string;
    tag_type: TagType;
    color?: string;
    allow_knowledge: boolean;
    allow_question: boolean;
  }) => Promise<void> | void;
  isSubmitting?: boolean;
}

export const TagFormDialog: React.FC<TagFormDialogProps> = ({
  open,
  onOpenChange,
  mode,
  initialTagType,
  tag,
  onSubmit,
  isSubmitting = false,
}) => {
  const resetKey = `${open ? '1' : '0'}:${tag?.id ?? ''}:${tag?.tag_type ?? initialTagType}:${tag?.name ?? ''}:${tag?.color ?? ''}:${tag?.allow_knowledge ?? ''}:${tag?.allow_question ?? ''}`;
  const [prevResetKey, setPrevResetKey] = React.useState(resetKey);
  const [name, setName] = React.useState(open ? (tag?.name ?? '') : '');
  const [tagType, setTagType] = React.useState<TagType>(
    open ? (tag?.tag_type ?? initialTagType) : initialTagType,
  );
  const [color, setColor] = React.useState<string>(
    open ? (tag?.color ?? SPACE_THEME_COLORS[0]) : SPACE_THEME_COLORS[0],
  );
  const [allowKnowledge, setAllowKnowledge] = React.useState(
    open ? (tag?.allow_knowledge ?? true) : true,
  );
  const [allowQuestion, setAllowQuestion] = React.useState(
    open ? (tag?.allow_question ?? false) : false,
  );

  if (resetKey !== prevResetKey) {
    setPrevResetKey(resetKey);
    if (open) {
      setTagType(tag?.tag_type ?? initialTagType);
      setName(tag?.name ?? '');
      setColor(tag?.color ?? SPACE_THEME_COLORS[0]);
      setAllowKnowledge(tag?.allow_knowledge ?? true);
      setAllowQuestion(tag?.allow_question ?? false);
    }
  }

  const handleSubmit = async () => {
    await onSubmit({
      name: name.trim(),
      tag_type: tagType,
      color: tagType === 'SPACE' ? color : undefined,
      allow_knowledge: tagType === 'SPACE' ? true : allowKnowledge,
      allow_question: tagType === 'SPACE' ? true : allowQuestion,
    });
  };

  const isSpaceTag = tagType === 'SPACE';
  const dialogTitle = mode === 'create' ? '新建标签' : '编辑标签';
  const dialogDescription = isSpaceTag ? '用于单选归类。' : '用于补充语义。';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn(isSpaceTag ? 'max-w-[500px]' : 'max-w-[580px]')}>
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
            <div className="grid gap-3 md:grid-cols-2">
              <label
                className={cn(
                  'flex cursor-pointer items-center gap-3 rounded-xl border border-border/80 bg-card px-4 py-3.5 shadow-surface',
                  SUBTLE_SURFACE_HOVER_CLASSNAME,
                )}
              >
                <Checkbox
                  id="tag-knowledge"
                  checked={allowKnowledge}
                  onCheckedChange={(checked) => setAllowKnowledge(Boolean(checked))}
                />
                <p className="text-sm font-semibold text-foreground">知识</p>
              </label>

              <label
                className={cn(
                  'flex cursor-pointer items-center gap-3 rounded-xl border border-border/80 bg-card px-4 py-3.5 shadow-surface',
                  SUBTLE_SURFACE_HOVER_CLASSNAME,
                )}
              >
                <Checkbox
                  id="tag-question"
                  checked={allowQuestion}
                  onCheckedChange={(checked) => setAllowQuestion(Boolean(checked))}
                />
                <p className="text-sm font-semibold text-foreground">题目</p>
              </label>
            </div>
          )}
        </div>

        <DialogFooter className="mt-2 gap-2 border-t border-border/70 pt-4 sm:space-x-0">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            onClick={() => void handleSubmit()}
            disabled={
              isSubmitting ||
              !name.trim() ||
              (tagType === 'TAG' && !allowKnowledge && !allowQuestion)
            }
          >
            {isSubmitting ? '处理中...' : mode === 'create' ? '创建' : '保存'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
