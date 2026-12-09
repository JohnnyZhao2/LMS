import React from 'react';

import { richTextToPlainText } from '@/lib/rich-text';
import { formatScore } from '@/lib/score';
import { cn } from '@/lib/utils';

import {
  QuestionDocumentResponsePanel,
  type QuestionChoiceOption,
} from './question-document-answer-panels';

type QuestionDocumentReadModeProps = {
  mode?: 'preview' | 'answer';
  className?: string;
  headerActions?: React.ReactNode;
  score?: string | number;
  questionType: import('@/types/common').QuestionType;
  content: string;
  options: QuestionChoiceOption[];
  answer: string | string[];
  response?: string | string[];
  explanation: string;
  showExplanation: boolean;
  disabled?: boolean;
  questionNumber?: number;
  onResponseChange?: (value: string | string[]) => void;
};

export const QuestionDocumentReadMode: React.FC<QuestionDocumentReadModeProps> = ({
  mode = 'preview',
  className,
  headerActions,
  score,
  questionType,
  content,
  options,
  answer,
  response,
  explanation,
  showExplanation,
  disabled = false,
  questionNumber,
  onResponseChange,
}) => {
  const isAnswerMode = mode === 'answer';
  const plainContent = richTextToPlainText(content || '').trim();
  const plainExplanation = richTextToPlainText(explanation || '').trim();

  return (
    <div
      className={cn(
        '@container flex flex-col gap-3.5 rounded-xl border border-border bg-background p-5',
        className,
      )}
    >
      {(questionNumber || headerActions) && (
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-text-muted">
          <div className="flex items-center gap-3">
            {questionNumber ? <span className="tabular-nums">第 {questionNumber} 题</span> : null}
            {score != null ? (
              <span className="shrink-0 tabular-nums">{formatScore(score)} 分</span>
            ) : null}
          </div>
          {headerActions}
        </div>
      )}

      <div className="whitespace-pre-wrap break-words text-[15px] font-medium leading-[1.6] text-foreground">
        {plainContent || '暂无题目内容'}
      </div>

      <QuestionDocumentResponsePanel
        questionType={questionType}
        options={options}
        answer={answer}
        response={response}
        disabled={disabled}
        interactive={isAnswerMode}
        onResponseChange={onResponseChange}
      />

      {!isAnswerMode && showExplanation && (
        <div className="whitespace-pre-wrap break-words pt-0.5 text-[12.5px] leading-relaxed text-text-muted/75">
          解析：{plainExplanation || '暂无答案解析'}
        </div>
      )}
    </div>
  );
};
