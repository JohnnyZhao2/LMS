import type {
  KnowledgeBulkImportItem,
  KnowledgeBulkImportTagItem,
} from '@/features/knowledge/api/knowledge';
import { sanitizeStepsHtml } from '@/lib/knowledge-content';
import {
  guessColumnMapping,
  splitTagCell,
  type ColumnMappingItem as GenericColumnMappingItem,
  type ParsedXlsxSheet,
  type XlsxImportFailure,
} from '@/lib/xlsx-import';
import type { RelatedLink } from '@/types/knowledge';

import { sanitizeRelatedLinks } from './related-links';

export type ImportTargetField =
  | 'external_key'
  | 'title'
  | 'space'
  | 'url'
  | 'summary'
  | 'content'
  | 'related_links'
  | 'tag_system'
  | 'tag_category'
  | 'tag_platform'
  | 'tag_target'
  | 'risk_level'
  | 'required_auth'
  | 'owner'
  | 'ignore';

export type KnowledgeFixedField = Exclude<ImportTargetField, 'ignore'>;
export type ColumnMappingItem = GenericColumnMappingItem<KnowledgeFixedField>;
export type { ParsedXlsxSheet };
export type KnowledgeImportFailure = XlsxImportFailure;

const TAG_CATEGORY_MAP: Partial<Record<ImportTargetField, string>> = {
  tag_system: '所属系统',
  tag_category: '所属类别',
  tag_platform: '执行平台',
  tag_target: '应急对象',
};

const HEADER_ALIAS_MAP: Record<string, KnowledgeFixedField> = {
  业务编号: 'external_key',
  知识编号: 'external_key',
  场景编号: 'external_key',
  预案编号: 'external_key',
  唯一编号: 'external_key',
  编号: 'external_key',
  external_key: 'external_key',
  标题: 'title',
  场景名称: 'title',
  场景: 'title',
  名称: 'title',
  space: 'space',
  空间: 'space',
  技术栈: 'space',
  文档链接: 'url',
  原文档链接: 'url',
  链接: 'url',
  针对故障: 'summary',
  适用场景: 'summary',
  故障现象: 'summary',
  场景说明: 'summary',
  简洁执行步骤: 'content',
  执行步骤: 'content',
  步骤摘要: 'content',
  执行路径: 'content',
  操作步骤: 'content',
  相关链接: 'related_links',
  所属系统: 'tag_system',
  系统: 'tag_system',
  分组: 'tag_system',
  所属分组: 'tag_system',
  所属类别: 'tag_category',
  类别: 'tag_category',
  分类: 'tag_category',
  执行平台: 'tag_platform',
  平台: 'tag_platform',
  应急对象: 'tag_target',
  对象: 'tag_target',
  风险级别: 'risk_level',
  风险等级: 'risk_level',
  所需授权: 'required_auth',
  审批权限: 'required_auth',
  负责人: 'owner',
  责任人: 'owner',
};

export function normalizeImportContent(raw: string): string {
  return sanitizeStepsHtml(raw.replace(/\r\n|\r|\n/g, '<br>'));
}

export function parseRelatedLinksCell(raw: string): RelatedLink[] {
  return sanitizeRelatedLinks(
    raw
      .split(/[,，\n]/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((part) => {
        const pipe = part.indexOf('|');
        return pipe >= 0
          ? { title: part.slice(0, pipe).trim(), url: part.slice(pipe + 1).trim() }
          : { title: '', url: part };
      }),
  );
}

/** 按表头别名自动预匹配 1 对 1 固定字段（未识别列默认不导入） */
export function guessDefaultColumnMapping(sheet: ParsedXlsxSheet): ColumnMappingItem[] {
  return guessColumnMapping(sheet, HEADER_ALIAS_MAP);
}

/** 按 1 对 1 固定字段映射组装批量导入请求体 */
export function resolveMappedImportRows(
  sheet: ParsedXlsxSheet,
  mappings: ColumnMappingItem[],
): {
  ready: KnowledgeBulkImportItem[];
  failures: KnowledgeImportFailure[];
  mappedFields: string[];
} {
  const ready: KnowledgeBulkImportItem[] = [];
  const failures: KnowledgeImportFailure[] = [];

  const backendFields = new Set<string>();
  for (const m of mappings) {
    if (m.target !== 'ignore') {
      backendFields.add(m.target in TAG_CATEGORY_MAP ? 'tags' : m.target);
    }
  }

  for (const row of sheet.dataRows) {
    const values: Partial<Record<KnowledgeFixedField, string>> = {};
    const tagItems: KnowledgeBulkImportTagItem[] = [];
    const seenTagNames = new Set<string>();

    for (const m of mappings) {
      if (m.target === 'ignore') continue;
      const val = (row.cells[m.colIndex] ?? '').trim();
      if (!val) continue;

      const tagCategory = TAG_CATEGORY_MAP[m.target];
      if (tagCategory) {
        for (const part of splitTagCell(val)) {
          if (!seenTagNames.has(part)) {
            seenTagNames.add(part);
            tagItems.push({ name: part, category: tagCategory });
          }
        }
      } else {
        values[m.target] = val;
      }
    }

    const title = values.title ?? '';
    const summary = values.summary ?? '';
    const url = values.url ?? '';
    const content = normalizeImportContent(values.content ?? '');
    if (!title && !summary && !url && !content) {
      failures.push({
        rowNumber: row.rowNumber,
        reason: '标题、针对故障、文档链接、步骤摘要都为空',
      });
      continue;
    }

    ready.push({
      row_number: row.rowNumber,
      ...(values.external_key && { external_key: values.external_key }),
      title,
      summary,
      content,
      risk_level: values.risk_level ?? '',
      required_auth: values.required_auth ?? '',
      owner: values.owner ?? '',
      external_doc_url: url,
      space_name: values.space ?? '',
      tag_items: tagItems,
      related_links: parseRelatedLinksCell(values.related_links ?? ''),
    });
  }

  return { ready, failures, mappedFields: Array.from(backendFields) };
}
