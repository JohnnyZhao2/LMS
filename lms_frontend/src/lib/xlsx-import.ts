export type ColumnMappingItem<TField extends string> = {
  colIndex: number;
  header: string;
  target: TField | 'ignore';
};

export type ParsedXlsxSheet = {
  fileName: string;
  headers: string[];
  dataRows: Array<{ rowNumber: number; cells: string[] }>;
};

export type XlsxImportFailure = { rowNumber: number; reason: string };

export interface XlsxBulkImportResult {
  created: number;
  updated: number;
  unchanged: number;
  failures: Array<{ row_number: number; reason: string }>;
}

export const splitTagCell = (raw: string): string[] =>
  raw
    .split(/[,，、;；]/)
    .map((p) => p.trim())
    .filter(Boolean);

/** 解析 xlsx 第一张表为原始表头 + 数据行（按需动态加载 xlsx，避免拖慢首屏） */
export async function readXlsxSheet(file: File): Promise<ParsedXlsxSheet> {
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
export function guessColumnMapping<TField extends string>(
  sheet: ParsedXlsxSheet,
  aliasMap: Record<string, TField>,
): ColumnMappingItem<TField>[] {
  const used = new Set<TField>();
  return sheet.headers.map((header, colIndex) => {
    const candidate = aliasMap[header.trim().toLowerCase()];
    const target = candidate && !used.has(candidate) ? (used.add(candidate), candidate) : 'ignore';
    return { colIndex, header, target };
  });
}
