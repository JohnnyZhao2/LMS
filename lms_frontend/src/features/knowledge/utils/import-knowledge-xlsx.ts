import type {
  KnowledgeBulkImportItem,
  KnowledgeBulkImportTagItem,
} from '@/features/knowledge/api/knowledge';
import type { RelatedLink } from '@/types/knowledge';
import { sanitizeStepsHtml } from '@/lib/knowledge-content';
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

export type ColumnMappingItem = { colIndex: number; header: string; target: ImportTargetField };
export type ParsedXlsxSheet = {
  fileName: string;
  headers: string[];
  dataRows: Array<{ rowNumber: number; cells: string[] }>;
};
export type KnowledgeImportFailure = { rowNumber: number; reason: string };

const TAG_CATEGORY_MAP: Partial<Record<ImportTargetField, string>> = {
  tag_system: '所属系统',
  tag_category: '所属类别',
  tag_platform: '执行平台',
  tag_target: '应急对象',
};

const HEADER_ALIAS_MAP: Record<string, ImportTargetField> = {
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

const splitCsv = (raw: string) =>
  raw
    .split(/[,，、;；]/)
    .map((p) => p.trim())
    .filter(Boolean);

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

/** 解析 xlsx 第一张表为原始表头 + 数据行（按需动态加载 xlsx，避免拖慢知识页首屏） */
export async function readKnowledgeXlsxSheet(file: File): Promise<ParsedXlsxSheet> {
  const XLSX = await import('xlsx');
  const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error('表格为空');

  const matrix = XLSX.utils.sheet_to_json<(string | number | null | undefined)[]>(
    workbook.Sheets[sheetName],
    { header: 1, defval: '', raw: false },
  );
  if (matrix.length < 2) throw new Error('表格至少需要表头和一行数据');

  const headers: string[] = [];
  const validColIndices: number[] = [];
  (matrix[0] ?? []).forEach((cell, idx) => {
    const text = String(cell ?? '').trim();
    if (text) {
      headers.push(text);
      validColIndices.push(idx);
    }
  });
  if (headers.length === 0) throw new Error('第一行表头为空');

  const dataRows: Array<{ rowNumber: number; cells: string[] }> = [];
  for (let i = 1; i < matrix.length; i += 1) {
    const rawRow = matrix[i] ?? [];
    const cells = validColIndices.map((idx) => String(rawRow[idx] ?? '').trim());
    if (cells.some(Boolean)) dataRows.push({ rowNumber: i + 1, cells });
  }
  if (dataRows.length === 0) throw new Error('没有可导入的数据行');

  return { fileName: file.name, headers, dataRows };
}

/** 按表头别名自动预匹配 1 对 1 固定字段（未识别列默认不导入） */
export function guessDefaultColumnMapping(sheet: ParsedXlsxSheet): ColumnMappingItem[] {
  const used = new Set<ImportTargetField>();
  return sheet.headers.map((header, colIndex) => {
    const candidate = HEADER_ALIAS_MAP[header.trim().toLowerCase()];
    const target = candidate && !used.has(candidate) ? (used.add(candidate), candidate) : 'ignore';
    return { colIndex, header, target };
  });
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
    if (m.target === 'ignore') continue;
    backendFields.add(m.target in TAG_CATEGORY_MAP ? 'tags' : m.target);
  }

  for (const row of sheet.dataRows) {
    let externalKey = '',
      title = '',
      summary = '',
      spaceName = '',
      contentRaw = '',
      url = '',
      relatedLinksRaw = '';
    let riskLevel = '',
      requiredAuth = '',
      owner = '';
    const tagItems: KnowledgeBulkImportTagItem[] = [];
    const seenTagNames = new Set<string>();

    for (const m of mappings) {
      if (m.target === 'ignore') continue;
      const val = (row.cells[m.colIndex] ?? '').trim();
      if (!val) continue;

      const tagCategory = TAG_CATEGORY_MAP[m.target];
      if (tagCategory) {
        for (const part of splitCsv(val)) {
          if (!seenTagNames.has(part)) {
            seenTagNames.add(part);
            tagItems.push({ name: part, category: tagCategory });
          }
        }
        continue;
      }

      switch (m.target) {
        case 'external_key':
          externalKey = val;
          break;
        case 'title':
          title = val;
          break;
        case 'space':
          spaceName = val;
          break;
        case 'url':
          url = val;
          break;
        case 'summary':
          summary = val;
          break;
        case 'content':
          contentRaw = val;
          break;
        case 'related_links':
          relatedLinksRaw = val;
          break;
        case 'risk_level':
          riskLevel = val;
          break;
        case 'required_auth':
          requiredAuth = val;
          break;
        case 'owner':
          owner = val;
          break;
      }
    }

    const content = normalizeImportContent(contentRaw);
    if (!title && !summary && !url && !content) {
      failures.push({
        rowNumber: row.rowNumber,
        reason: '标题、针对故障、文档链接、步骤摘要都为空',
      });
      continue;
    }

    ready.push({
      row_number: row.rowNumber,
      ...(externalKey && { external_key: externalKey }),
      title,
      summary,
      content,
      risk_level: riskLevel,
      required_auth: requiredAuth,
      owner,
      external_doc_url: url,
      space_name: spaceName,
      tag_items: tagItems,
      related_links: parseRelatedLinksCell(relatedLinksRaw),
    });
  }

  return { ready, failures, mappedFields: Array.from(backendFields) };
}
