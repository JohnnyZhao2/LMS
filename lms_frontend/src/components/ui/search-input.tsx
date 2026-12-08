import { Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export const DESKTOP_SEARCH_INPUT_CLASSNAME = 'min-w-0 w-[20rem] max-w-full shrink-0';

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  inputRef?: React.Ref<HTMLInputElement>;
  ariaLabel?: string;
  onClear?: () => void;
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;
}

export function SearchInput({
  value,
  onChange,
  placeholder = '搜索...',
  className,
  inputClassName,
  inputRef,
  ariaLabel,
  onClear,
  onKeyDown,
}: SearchInputProps) {
  return (
    <div className={cn('relative w-full min-w-0', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
      <Input
        ref={inputRef}
        aria-label={ariaLabel}
        className={cn(
          'h-11 rounded-xl border-border/60 bg-background pl-9 text-[13px] shadow-none',
          onClear ? 'pr-9' : 'pr-4',
          inputClassName,
        )}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
      />
      {onClear && value && (
        <button
          type="button"
          onClick={onClear}
          aria-label="清空搜索"
          className="absolute top-1/2 right-2.5 inline-flex h-5 w-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-0 bg-black/[0.06] p-0 text-[#64748b] transition-colors hover:bg-black/[0.12] hover:text-foreground"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}
