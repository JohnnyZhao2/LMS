import React from 'react';
import { Check } from 'lucide-react';

import { cn } from '@/lib/utils';

export const QuestionChoiceIndicator: React.FC<{
  selected: boolean;
  shape?: 'circle' | 'square';
  className?: string;
  selectedClassName?: string;
  unselectedClassName?: string;
  iconClassName?: string;
  dotClassName?: string;
}> = ({
  selected,
  shape = 'circle',
  className,
  selectedClassName = 'border-primary-500 bg-primary-500',
  unselectedClassName = 'border-border bg-background',
  iconClassName,
  dotClassName,
}) => (
  <span
    className={cn(
      'inline-flex h-4 w-4 shrink-0 items-center justify-center border-2 transition-colors',
      shape === 'circle' ? 'rounded-full' : 'rounded-[4px]',
      selected ? selectedClassName : unselectedClassName,
      className,
    )}
    aria-hidden="true"
  >
    {shape === 'square' ? (
      <Check
        className={cn(
          'h-[10px] w-[10px] text-white',
          selected ? 'opacity-100' : 'opacity-0',
          iconClassName,
        )}
      />
    ) : (
      <span
        className={cn(
          'block h-[6px] w-[6px] rounded-full bg-white',
          selected ? 'opacity-100' : 'opacity-0',
          dotClassName,
        )}
      />
    )}
  </span>
);

export const QuestionChoiceRow: React.FC<{
  optionKey: string;
  label: React.ReactNode;
  selected: boolean;
  indicatorShape?: 'circle' | 'square';
  interactive?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}> = ({
  optionKey,
  label,
  selected,
  indicatorShape = 'circle',
  interactive = false,
  disabled = false,
  onClick,
}) => {
  const Comp = interactive ? 'button' : 'div';

  return (
    <Comp
      type={interactive ? 'button' : undefined}
      onClick={interactive && !disabled ? onClick : undefined}
      className={cn(
        'group flex w-full items-center gap-2.5 text-left transition-colors',
        interactive && !disabled && 'cursor-pointer',
        disabled && 'cursor-default opacity-75',
      )}
    >
      <QuestionChoiceIndicator
        selected={selected}
        shape={indicatorShape}
        className="h-[14px] w-[14px] border"
        selectedClassName="border-primary-500 bg-primary-500"
        unselectedClassName="border-gray-300 bg-transparent"
        iconClassName="h-[8px] w-[8px]"
        dotClassName="h-[5px] w-[5px] bg-white"
      />
      <div
        className={cn(
          'min-w-0 flex-1 whitespace-pre-wrap break-words bg-transparent py-1 text-[14px] leading-[1.5] transition-colors',
          interactive && cn('rounded-md px-1.5', !disabled && 'group-hover:bg-muted/45'),
          selected ? 'font-medium text-foreground' : 'text-foreground/75',
        )}
      >
        {label || optionKey || '未填写选项内容'}
      </div>
    </Comp>
  );
};
