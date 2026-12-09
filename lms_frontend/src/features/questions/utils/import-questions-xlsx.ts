import type { QuestionBulkImportItem } from '@/api/questions/create-question';
import {
  guessColumnMapping,
  splitTagCell,
  type ColumnMappingItem,
  type ParsedXlsxSheet,
  type XlsxImportFailure,
} from '@/lib/xlsx-import';
import type { QuestionType } from '@/types/common';

export type QuestionImportField =
  | 'question_type'
  | 'content'
  | 'answer'
  | 'explanation'
  | 'space'
  | 'tags'
  | 'options_raw'
  | 'option_a'
  | 'option_b'
  | 'option_c'
  | 'option_d'
  | 'option_e'
  | 'option_f';

export type QuestionColumnMapping = ColumnMappingItem<QuestionImportField>;

const OPTION_LETTERS = ['a', 'b', 'c', 'd', 'e', 'f'] as const;

const OPTION_FIELD_KEYS = OPTION_LETTERS.map(
  (ch) => [`option_${ch}` as QuestionImportField, ch.toUpperCase()] as const,
);

const HEADER_ALIAS_MAP: Record<string, QuestionImportField> = {
  题型: 'question_type',
  题目类型: 'question_type',
  类型: 'question_type',
  question_type: 'question_type',
  题干: 'content',
  题目: 'content',
  题目内容: 'content',
  问题: 'content',
  content: 'content',
  答案: 'answer',
  正确答案: 'answer',
  参考答案: 'answer',
  answer: 'answer',
  解析: 'explanation',
  答案解析: 'explanation',
  题目解析: 'explanation',
  explanation: 'explanation',
  空间: 'space',
  所属空间: 'space',
  space: 'space',
  技术栈: 'space',
  标签: 'tags',
  题目标签: 'tags',
  tags: 'tags',
  选项: 'options_raw',
  选项列表: 'options_raw',
  options: 'options_raw',
  ...Object.fromEntries(
    OPTION_LETTERS.flatMap((ch) => {
      const target = `option_${ch}` as QuestionImportField;
      return [
        [`选项${ch}`, target],
        [`选项 ${ch}`, target],
        [ch, target],
      ];
    }),
  ),
};

const QUESTION_TYPE_ALIAS: Record<string, QuestionType> = {
  single_choice: 'SINGLE_CHOICE',
  单选: 'SINGLE_CHOICE',
  单选题: 'SINGLE_CHOICE',
  multiple_choice: 'MULTIPLE_CHOICE',
  多选: 'MULTIPLE_CHOICE',
  多选题: 'MULTIPLE_CHOICE',
  true_false: 'TRUE_FALSE',
  判断: 'TRUE_FALSE',
  判断题: 'TRUE_FALSE',
  是非: 'TRUE_FALSE',
  是非题: 'TRUE_FALSE',
  short_answer: 'SHORT_ANSWER',
  简答: 'SHORT_ANSWER',
  简答题: 'SHORT_ANSWER',
  问答: 'SHORT_ANSWER',
  问答题: 'SHORT_ANSWER',
  主观题: 'SHORT_ANSWER',
};

const TRUE_VALUES = new Set(['true', 't', '1', '正确', '对', '是', '√', 'yes', 'y']);
const FALSE_VALUES = new Set(['false', 'f', '0', '错误', '错', '否', '×', 'no', 'n']);

export function parseQuestionType(raw: string): QuestionType | null {
  return QUESTION_TYPE_ALIAS[raw.trim().toLowerCase()] ?? null;
}

export function parseRawOptionsCell(raw: string): Array<{ key: string; value: string }> {
  return raw
    .split(/\r\n|\r|\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, idx) => {
      const match = line.match(/^([A-Za-z])[\s.、:：)）]+(.*)$/);
      return match && match[2].trim()
        ? { key: match[1].toUpperCase(), value: match[2].trim() }
        : { key: String.fromCharCode(65 + idx), value: line };
    });
}

export function parseChoiceAnswerKeys(raw: string): string[] {
  const upper = raw.trim().toUpperCase();
  if (!upper) return [];
  const parts = /^[A-Z]+$/.test(upper)
    ? upper.split('')
    : upper
        .split(/[\s,，、;；|/.]+/)
        .map((p) => p.trim())
        .filter((p) => /^[A-Z]$/.test(p));
  return Array.from(new Set(parts));
}

export function guessQuestionColumnMapping(sheet: ParsedXlsxSheet): QuestionColumnMapping[] {
  return guessColumnMapping(sheet, HEADER_ALIAS_MAP);
}

export function resolveMappedQuestionRows(
  sheet: ParsedXlsxSheet,
  mappings: QuestionColumnMapping[],
): {
  ready: QuestionBulkImportItem[];
  failures: XlsxImportFailure[];
} {
  const ready: QuestionBulkImportItem[] = [];
  const failures: XlsxImportFailure[] = [];

  for (const row of sheet.dataRows) {
    const values: Partial<Record<QuestionImportField, string>> = {};
    for (const m of mappings) {
      if (m.target === 'ignore') continue;
      const val = (row.cells[m.colIndex] ?? '').trim();
      if (val) values[m.target] = val;
    }

    const content = values.content ?? '';
    if (!content) {
      failures.push({ rowNumber: row.rowNumber, reason: '题干为空' });
      continue;
    }

    const explicitOptions = OPTION_FIELD_KEYS.flatMap(([field, key]) =>
      values[field] ? [{ key, value: values[field]! }] : [],
    );
    const options =
      explicitOptions.length > 0
        ? explicitOptions
        : values.options_raw
          ? parseRawOptionsCell(values.options_raw)
          : [];

    const rawAnswer = values.answer ?? '';
    const lowerAns = rawAnswer.trim().toLowerCase();
    let questionType = parseQuestionType(values.question_type ?? '');
    if (!questionType) {
      if (values.question_type) {
        failures.push({
          rowNumber: row.rowNumber,
          reason: `无法识别题型「${values.question_type}」`,
        });
        continue;
      }
      if (options.length > 0) {
        questionType =
          parseChoiceAnswerKeys(rawAnswer).length > 1 ? 'MULTIPLE_CHOICE' : 'SINGLE_CHOICE';
      } else {
        questionType =
          TRUE_VALUES.has(lowerAns) || FALSE_VALUES.has(lowerAns) ? 'TRUE_FALSE' : 'SHORT_ANSWER';
      }
    }

    let answer: string | string[] = rawAnswer;
    if (questionType === 'SINGLE_CHOICE') {
      const keys = parseChoiceAnswerKeys(rawAnswer);
      if (keys.length > 1) {
        failures.push({ rowNumber: row.rowNumber, reason: '单选题只能设置一个正确答案' });
        continue;
      }
      answer = keys[0] ?? rawAnswer.trim().toUpperCase();
    } else if (questionType === 'MULTIPLE_CHOICE') {
      answer = parseChoiceAnswerKeys(rawAnswer);
    } else if (questionType === 'TRUE_FALSE') {
      answer = TRUE_VALUES.has(lowerAns)
        ? 'TRUE'
        : FALSE_VALUES.has(lowerAns)
          ? 'FALSE'
          : rawAnswer.trim().toUpperCase();
    }

    ready.push({
      row_number: row.rowNumber,
      question_type: questionType,
      content,
      options:
        questionType === 'SINGLE_CHOICE' || questionType === 'MULTIPLE_CHOICE' ? options : [],
      answer,
      explanation: values.explanation ?? '',
      space_name: values.space ?? '',
      tag_items: splitTagCell(values.tags ?? '').map((name) => ({ name })),
    });
  }

  return { ready, failures };
}
