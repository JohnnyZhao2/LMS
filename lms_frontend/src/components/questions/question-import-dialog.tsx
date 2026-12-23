import * as React from 'react';

import {
  useBulkImportQuestions,
  type QuestionBulkImportItem,
} from '@/api/questions/create-question';
import {
  XlsxImportDialog,
  type XlsxImportFieldGroup,
} from '@/components/common/xlsx-import-dialog';
import {
  guessQuestionColumnMapping,
  resolveMappedQuestionRows,
  type QuestionImportField,
} from '@/lib/import-questions-xlsx';
import type { Question } from '@/types/question';

const FIELD_GROUPS: XlsxImportFieldGroup<QuestionImportField>[] = [
  {
    key: 'basic',
    label: '基础信息',
    fields: [
      ['question_type', '题型', '支持单选/多选/判断/简答；不映射时将按选项与答案自动推断'],
      ['content', '题干'],
      ['answer', '答案', '单选填 A；多选填 A,C 或 AC；判断填 正确/错误；简答填参考答案'],
      ['explanation', '解析'],
      ['space', '所属空间'],
      ['tags', '标签', '多个标签用逗号或顿号分隔，不存在时自动创建'],
    ],
  },
  {
    key: 'options',
    label: '选项配置',
    fields: [
      ['option_a', '选项 A'],
      ['option_b', '选项 B'],
      ['option_c', '选项 C'],
      ['option_d', '选项 D'],
      ['option_e', '选项 E'],
      ['option_f', '选项 F'],
      ['options_raw', '合并选项列', '若所有选项在同一列按行书写，可只映射此列'],
    ],
  },
];

interface QuestionImportDialogProps {
  triggerLabel?: string;
  triggerTooltip?: string;
  triggerVariant?: 'ghost' | 'outline';
  triggerClassName?: string;
  description?: string;
  onImported?: (questions: Question[]) => void;
}

export const QuestionImportDialog: React.FC<QuestionImportDialogProps> = ({
  triggerLabel,
  triggerTooltip,
  triggerVariant,
  triggerClassName,
  description,
  onImported,
}) => {
  const { mutateAsync: mutateImportAsync } = useBulkImportQuestions();

  const handleImport = React.useCallback(
    async ({ items, dryRun }: { items: QuestionBulkImportItem[]; dryRun?: boolean }) => {
      const result = await mutateImportAsync({
        items,
        ...(dryRun ? { dry_run: true } : {}),
      });
      if (!dryRun && result.questions?.length) {
        onImported?.(result.questions);
      }
      return result;
    },
    [mutateImportAsync, onImported],
  );

  return (
    <XlsxImportDialog<QuestionImportField, QuestionBulkImportItem>
      title="导入题目"
      description={
        description ??
        (onImported
          ? '确认表格列与系统字段的对应关系，导入后会同步入题库并加入当前试卷'
          : undefined)
      }
      triggerLabel={triggerLabel}
      triggerTooltip={
        triggerTooltip ??
        (onImported ? '上传 Excel 批量导入题目并加入试卷' : '上传 Excel 批量导入题目')
      }
      triggerVariant={triggerVariant}
      triggerClassName={triggerClassName}
      summaryMode="create"
      formatSuccessToast={
        onImported ? (result) => `已导入 ${result.created} 道题目并加入试卷` : undefined
      }
      fieldGroups={FIELD_GROUPS}
      guessMapping={guessQuestionColumnMapping}
      resolveRows={resolveMappedQuestionRows}
      onImport={handleImport}
    />
  );
};
