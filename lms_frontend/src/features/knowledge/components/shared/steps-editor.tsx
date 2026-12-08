import * as React from 'react';
import {
  formatStepsDisplayHtml,
  KNOWLEDGE_STEPS_CONTENT_CLASSNAME,
  sanitizeStepsHtml,
} from '@/lib/knowledge-content';
import { cn } from '@/lib/utils';

interface StepsEditorProps {
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  className?: string;
  editorClassName?: string;
  minHeight?: number;
}

/**
 * 极简步骤摘要编辑：contenteditable，支持换行与浏览器原生加粗
 */
export function StepsEditor({
  value,
  onChange,
  onBlur,
  placeholder = '填写简洁执行步骤…',
  className,
  editorClassName,
  minHeight = 72,
}: StepsEditorProps) {
  const ref = React.useRef<HTMLDivElement | null>(null);
  const lastHtmlRef = React.useRef(value);

  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (document.activeElement === el && value === lastHtmlRef.current) return;
    const safe = formatStepsDisplayHtml(value || '');
    if (el.innerHTML === safe) return;
    el.innerHTML = safe;
    lastHtmlRef.current = sanitizeStepsHtml(value || '');
  }, [value]);

  const emitChange = React.useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const next = sanitizeStepsHtml(el.innerHTML);
    lastHtmlRef.current = next;
    onChange(next);
  }, [onChange]);

  return (
    <div className={className}>
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        onInput={emitChange}
        onBlur={() => {
          emitChange();
          onBlur?.();
        }}
        data-placeholder={placeholder}
        className={cn(
          KNOWLEDGE_STEPS_CONTENT_CLASSNAME,
          'w-full text-[14px] leading-[1.68] text-foreground/90 break-words whitespace-pre-wrap outline-none',
          'empty:before:pointer-events-none empty:before:text-text-muted/60 empty:before:content-[attr(data-placeholder)]',
          editorClassName,
        )}
        style={{ minHeight }}
      />
    </div>
  );
}
