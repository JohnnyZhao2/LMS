import React from 'react';
import { Loader2, Save, Trash2, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { normalizeQuestionTypeFields } from '@/config/questions';
import { cn } from '@/lib/utils';
import type { QuestionType, SimpleTag, Tag } from '@/types/common';

import { QuestionDocumentAnswerEditor } from './question-document-answer-panels';
import { QuestionMetaToolbar } from './question-meta-toolbar';

export interface QuestionEditCardValue {
  questionId: number | null;
  questionType: QuestionType;
  spaceTagId?: number | null;
  content: string;
  options: Array<{ key: string; value: string }>;
  answer: string | string[];
  explanation: string;
  showExplanation: boolean;
  score: string;
  tags?: SimpleTag[];
}

interface QuestionEditCardProps {
  item: QuestionEditCardValue;
  className?: string;
  spaceTags?: Tag[];
  showScore?: boolean;
  lockQuestionType?: boolean;
  onChange: (patch: Partial<QuestionEditCardValue>) => void;
  onFocus?: () => void;
  onDelete?: () => void;
  onSave?: () => void;
  onCancel?: () => void;
  isSaving?: boolean;
}

export const QuestionEditCard: React.FC<QuestionEditCardProps> = ({
  item,
  className,
  spaceTags,
  showScore = false,
  lockQuestionType,
  onChange,
  onFocus,
  onDelete,
  onSave,
  onCancel,
  isSaving = false,
}) => {
  const actions = [
    onCancel && {
      key: 'cancel',
      label: '取消',
      onClick: onCancel,
      loading: false,
      icon: X,
      className: 'text-text-muted/70 hover:bg-muted/70 hover:text-foreground',
    },
    onDelete && {
      key: 'delete',
      label: '删除',
      onClick: onDelete,
      loading: false,
      icon: Trash2,
      className: 'text-text-muted/70 hover:bg-destructive/10 hover:text-destructive',
    },
    onSave && {
      key: 'save',
      label: '保存',
      onClick: onSave,
      loading: isSaving,
      icon: Save,
      className: 'text-primary hover:bg-primary/10 hover:text-primary',
    },
  ].filter((a): a is NonNullable<typeof a> => Boolean(a));

  return (
    <div className="group flex items-start gap-2.5 transition-all">
      <div
        onClick={onFocus}
        className={cn(
          'flex min-w-0 flex-1 flex-col gap-3.5 rounded-xl border border-border bg-background p-5',
          className,
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <QuestionMetaToolbar
              questionType={item.questionType}
              staticType={lockQuestionType ?? !!item.questionId}
              onQuestionTypeChange={(value) => {
                const normalized = normalizeQuestionTypeFields(
                  { options: item.options, answer: item.answer },
                  value,
                );
                onChange({
                  questionType: value,
                  options: normalized.options ?? item.options,
                  answer: normalized.answer ?? item.answer,
                });
              }}
              score={item.score}
              onScoreChange={(value) => onChange({ score: value })}
              showScore={showScore}
              spaceTags={spaceTags}
              spaceTagId={item.spaceTagId}
              selectedTags={item.tags ?? []}
              onSpaceTagIdChange={(value) => onChange({ spaceTagId: value })}
              onTagAdd={(tag) => {
                const prevTags = item.tags ?? [];
                const nextTags = prevTags.some((t) => t.id === tag.id)
                  ? prevTags.map((t) => (t.id === tag.id ? tag : t))
                  : [...prevTags, tag];
                onChange({ tags: nextTags });
              }}
              onTagRemove={(tagId) =>
                onChange({
                  tags: (item.tags ?? []).filter((t) => t.id !== tagId),
                })
              }
            />
          </div>
          {actions.length > 0 && (
            <div className="flex shrink-0 items-center gap-0.5">
              {actions.map(({ key, label, onClick, loading, icon: Icon, className: btnCls }) => (
                <Button
                  key={key}
                  variant="ghost"
                  size="icon"
                  className={cn(
                    'h-6 w-6 rounded-md border-none bg-transparent p-0 shadow-none',
                    btnCls,
                  )}
                  onClick={(event) => {
                    event.stopPropagation();
                    onClick();
                  }}
                  disabled={isSaving}
                  aria-label={label}
                  title={label}
                >
                  {loading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Icon className="h-3.5 w-3.5" />
                  )}
                </Button>
              ))}
            </div>
          )}
        </div>

        <Textarea
          autoResize
          interactionStyle="minimal"
          value={item.content}
          onChange={(event) => onChange({ content: event.target.value })}
          rows={1}
          placeholder="输入题干内容..."
          className="min-h-[24px] resize-none border-none bg-transparent px-0 py-0 text-[15px] font-medium leading-[1.6] text-foreground shadow-none placeholder:text-text-muted/45 focus-visible:ring-0"
        />

        <QuestionDocumentAnswerEditor
          questionType={item.questionType}
          options={item.options}
          answer={item.answer}
          onOptionsChange={(value) => onChange({ options: value })}
          onAnswerChange={(value) => onChange({ answer: value })}
        />

        <div className="mt-auto flex items-start pt-0.5 text-[12.5px] leading-relaxed text-text-muted/70">
          <span className="shrink-0">解析：</span>
          <Textarea
            autoResize
            interactionStyle="minimal"
            value={item.explanation}
            onChange={(event) => {
              const next = event.target.value;
              onChange({ explanation: next, showExplanation: Boolean(next.trim()) });
            }}
            rows={1}
            placeholder="添加解析（可选）"
            className="min-h-[20px] min-w-0 flex-1 resize-none border-none bg-transparent px-0 py-0 text-[12.5px] leading-relaxed text-text-muted/85 shadow-none placeholder:text-text-muted/45 focus-visible:text-foreground focus-visible:ring-0"
          />
        </div>
      </div>
    </div>
  );
};
