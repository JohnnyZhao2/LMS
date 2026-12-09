import React from 'react';

import { Textarea } from '@/components/ui/textarea';
import { ensureChoiceOptions } from '@/config/questions';
import type { QuestionType } from '@/types/common';

import { QuestionChoiceRow } from './question-document-shared';
import {
  QUESTION_TRUE_FALSE_ITEMS,
  normalizeQuestionValueToArray,
} from './question-document-utils';
import { AnswerInput, OptionsInput } from './question-form-inputs';

export interface QuestionChoiceOption {
  key: string;
  value: string;
}

interface QuestionDocumentAnswerEditorProps {
  questionType: QuestionType;
  options: QuestionChoiceOption[];
  answer: string | string[];
  readOnly?: boolean;
  onOptionsChange?: (value: QuestionChoiceOption[]) => void;
  onAnswerChange?: (value: string | string[]) => void;
}

export const QuestionDocumentAnswerEditor: React.FC<QuestionDocumentAnswerEditorProps> = ({
  questionType,
  options,
  answer,
  readOnly = false,
  onOptionsChange,
  onAnswerChange,
}) => {
  const choiceOptions = ensureChoiceOptions(options);
  const isChoiceType = questionType === 'SINGLE_CHOICE' || questionType === 'MULTIPLE_CHOICE';

  if (isChoiceType) {
    return (
      <OptionsInput
        questionType={questionType}
        value={choiceOptions}
        onChange={(value) => onOptionsChange?.(value)}
        answer={answer}
        onAnswerChange={(value) => onAnswerChange?.(value)}
        disabled={readOnly}
      />
    );
  }

  return (
    <AnswerInput
      questionType={questionType}
      value={answer}
      onChange={(value) => onAnswerChange?.(value)}
      disabled={readOnly}
    />
  );
};

const SHORT_ANSWER_FIELD_CLASSNAME =
  'h-56 min-h-0 resize-none overflow-y-auto scrollbar-subtle rounded-[14px] border-border bg-background px-4 py-3 text-[15px] leading-7';

export const ShortAnswerTextarea: React.FC<{
  value: string;
  readOnly?: boolean;
  placeholder?: string;
  onChange?: (value: string) => void;
  onBlur?: () => void;
}> = ({ value, readOnly = false, placeholder, onChange, onBlur }) => (
  <Textarea
    readOnly={readOnly}
    value={value}
    onChange={onChange ? (event) => onChange(event.target.value) : undefined}
    onBlur={onBlur}
    rows={8}
    placeholder={placeholder}
    className={SHORT_ANSWER_FIELD_CLASSNAME}
  />
);

interface QuestionDocumentResponsePanelProps {
  questionType: QuestionType;
  options: QuestionChoiceOption[];
  answer: string | string[];
  response?: string | string[];
  disabled?: boolean;
  interactive?: boolean;
  compact?: boolean;
  onResponseChange?: (value: string | string[]) => void;
}

export const QuestionDocumentResponsePanel: React.FC<QuestionDocumentResponsePanelProps> = ({
  questionType,
  options,
  answer,
  response,
  disabled = false,
  interactive = false,
  compact = false,
  onResponseChange,
}) => {
  const activeValues = interactive
    ? normalizeQuestionValueToArray(response, questionType)
    : normalizeQuestionValueToArray(answer, questionType);

  const handleResponseToggle = (key: string) => {
    if (!interactive || disabled || !onResponseChange) {
      return;
    }

    if (questionType === 'MULTIPLE_CHOICE') {
      onResponseChange(
        activeValues.includes(key)
          ? activeValues.filter((item) => item !== key)
          : [...activeValues, key],
      );
      return;
    }

    onResponseChange(key);
  };

  if (questionType === 'SHORT_ANSWER') {
    const responseText = typeof response === 'string' ? response : '';
    const editing = interactive && !disabled;
    const value = editing
      ? responseText
      : (interactive ? responseText : String(answer || '')).replace(/\r\n/g, '\n').trim();

    if (compact && !interactive) {
      return (
        <div className="line-clamp-3 rounded-lg bg-muted/35 px-3 py-2 text-[14px] leading-relaxed text-foreground/80">
          {value || '暂无参考答案'}
        </div>
      );
    }

    return (
      <ShortAnswerTextarea
        value={value}
        readOnly={!editing}
        placeholder={
          editing ? '请填写答案' : value ? undefined : interactive ? '未作答' : '暂无参考答案'
        }
        onChange={editing ? (next) => onResponseChange?.(next) : undefined}
      />
    );
  }

  if (questionType === 'TRUE_FALSE') {
    return (
      <div className="space-y-1.5">
        {QUESTION_TRUE_FALSE_ITEMS.map((item) => (
          <QuestionChoiceRow
            key={item.key}
            optionKey={item.key}
            label={item.label}
            selected={activeValues.includes(item.key)}
            indicatorShape="circle"
            interactive={interactive}
            disabled={disabled}
            onClick={() => {
              if (!disabled) {
                onResponseChange?.(item.key);
              }
            }}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {options.map((option) => (
        <QuestionChoiceRow
          key={option.key}
          optionKey={option.key}
          label={option.value}
          selected={activeValues.includes(option.key)}
          indicatorShape={questionType === 'MULTIPLE_CHOICE' ? 'square' : 'circle'}
          interactive={interactive}
          disabled={disabled}
          onClick={() => handleResponseToggle(option.key)}
        />
      ))}
    </div>
  );
};
