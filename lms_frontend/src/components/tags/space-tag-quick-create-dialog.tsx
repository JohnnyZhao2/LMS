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
import {
  SpaceColorRingPicker,
  SPACE_THEME_COLORS,
} from '@/components/common/space-color-ring-picker';

interface SpaceTagQuickCreateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode?: 'create' | 'edit';
  initialName?: string;
  initialColor?: string;
  onSubmit: (payload: { name: string; color: string }) => Promise<void> | void;
  isSubmitting?: boolean;
}

export const SpaceTagQuickCreateDialog: React.FC<SpaceTagQuickCreateDialogProps> = ({
  open,
  onOpenChange,
  mode = 'create',
  initialName = '',
  initialColor = SPACE_THEME_COLORS[0],
  onSubmit,
  isSubmitting = false,
}) => {
  const resetKey = `${open ? '1' : '0'}:${initialName}:${initialColor}`;
  const [prevResetKey, setPrevResetKey] = React.useState(resetKey);
  const [step, setStep] = React.useState<1 | 2>(1);
  const [name, setName] = React.useState(open ? initialName : '');
  const [color, setColor] = React.useState<string>(open ? initialColor : SPACE_THEME_COLORS[0]);

  if (resetKey !== prevResetKey) {
    setPrevResetKey(resetKey);
    setStep(1);
    setName(open ? initialName : '');
    setColor(open ? initialColor : SPACE_THEME_COLORS[0]);
  }

  const handleSubmit = async () => {
    if (!name.trim()) {
      return;
    }
    await onSubmit({
      name: name.trim(),
      color,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[480px]">
        {step === 1 ? (
          <div className="flex flex-col items-center py-2 text-center">
            <div className="relative mb-4 h-11 w-11">
              <span className="absolute left-1/2 top-0 h-4 w-4 -translate-x-1/2 rounded-full border-2 border-primary-300" />
              <span className="absolute left-0 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full border-2 border-secondary-300" />
              <span className="absolute right-0 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full border-2 border-destructive-300" />
              <span className="absolute bottom-0 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full border-2 border-primary-600" />
            </div>

            <DialogHeader className="items-center text-center sm:text-center">
              <DialogTitle className="text-xl font-semibold text-foreground">
                {mode === 'create' ? '创建新 Space' : '编辑 Space'}
              </DialogTitle>
              <DialogDescription className="max-w-[360px] text-center leading-6">
                {mode === 'create'
                  ? 'Space 是知识卡片的单选归类。你可以直接上传卡片到 Space，也可以从概览中选择卡片。'
                  : '先更新名称，再确认颜色。整个管理端都统一走这一套 Space 编辑流程。'}
              </DialogDescription>
            </DialogHeader>

            <div className="mt-6 w-full max-w-[360px]">
              <Input
                id="space-tag-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && name.trim()) {
                    e.preventDefault();
                    setStep(2);
                  }
                }}
                placeholder="输入 Space 名称"
                maxLength={20}
                autoFocus
                className="h-11 text-center text-[15px]"
              />
            </div>

            <DialogFooter className="mt-6 w-full justify-center sm:justify-center">
              <Button
                type="button"
                onClick={() => setStep(2)}
                disabled={!name.trim()}
                className="min-w-[120px]"
              >
                下一步
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="flex flex-col items-center py-2 text-center">
            <DialogHeader className="items-center text-center sm:text-center">
              <DialogTitle className="text-xl font-semibold text-foreground">
                选择主题色
              </DialogTitle>
              <DialogDescription className="max-w-[360px] text-center leading-6">
                颜色会帮助你更快识别这个 Space。先选一个你最顺眼的标记色。
              </DialogDescription>
            </DialogHeader>

            <div className="mt-5 flex w-full justify-center rounded-xl border border-border/80 bg-muted/30 px-4 py-4">
              <SpaceColorRingPicker value={color} onChange={setColor} />
            </div>

            <DialogFooter className="mt-6 w-full justify-center gap-2 sm:justify-center sm:space-x-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep(1)}
                className="min-w-[104px]"
              >
                上一步
              </Button>
              <Button
                type="button"
                onClick={() => void handleSubmit()}
                disabled={isSubmitting || !name.trim()}
                className="min-w-[104px]"
              >
                {isSubmitting ? '保存中' : mode === 'create' ? '保存' : '更新'}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
