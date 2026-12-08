import * as React from 'react';
import { ArrowRight, CircleHelp, FileSpreadsheet, Upload, X } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { SegmentedControl } from '@/components/ui/segmented-control';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tooltip } from '@/components/ui/tooltip';
import {
  useBulkImportKnowledge,
  type KnowledgeBulkImportResult,
} from '@/features/knowledge/api/knowledge';
import {
  guessDefaultColumnMapping,
  parseRelatedLinksCell,
  readKnowledgeXlsxSheet,
  resolveMappedImportRows,
  type ColumnMappingItem,
  type ImportTargetField,
  type ParsedXlsxSheet,
} from '@/features/knowledge/utils/import-knowledge-xlsx';
import { getRelatedLinkDisplayText } from '@/features/knowledge/utils/related-links';
import { cn } from '@/lib/utils';
import { showApiError } from '@/lib/error-handler';

type FixedField = Exclude<ImportTargetField, 'ignore'>;
type FieldDef = [target: FixedField, label: string, tip?: string];

const XLSX_ACCEPT =
  '.xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel';

const FIELD_GROUPS: Array<{ key: string; label: string; fields: FieldDef[] }> = [
  {
    key: 'basic',
    label: '基础信息',
    fields: [
      ['title', '标题'],
      ['external_key', '业务编号', '相同业务编号将自动更新已有知识，避免重复创建'],
      ['space', '空间'],
      ['url', '文档链接'],
      ['summary', '针对故障'],
      ['content', '步骤摘要'],
      ['related_links', '相关链接'],
    ],
  },
  {
    key: 'tags',
    label: '分类标签',
    fields: [
      ['tag_system', '所属系统'],
      ['tag_category', '所属类别'],
      ['tag_platform', '执行平台'],
      ['tag_target', '应急对象'],
    ],
  },
  {
    key: 'meta',
    label: '补充信息',
    fields: [
      ['risk_level', '风险级别'],
      ['required_auth', '所需授权'],
      ['owner', '负责人'],
    ],
  },
];

export const KnowledgeImportDialog: React.FC = () => {
  const { mutateAsync: mutateImportAsync } = useBulkImportKnowledge();
  const [importProgress, setImportProgress] = React.useState<string | null>(null);
  const [pendingSheet, setPendingSheet] = React.useState<ParsedXlsxSheet | null>(null);
  const [columnMappings, setColumnMappings] = React.useState<ColumnMappingItem[]>([]);
  const [activeGroup, setActiveGroup] = React.useState('basic');
  const [dryRun, setDryRun] = React.useState<{
    loading: boolean;
    result: KnowledgeBulkImportResult | null;
  }>({ loading: false, result: null });

  const importInputRef = React.useRef<HTMLInputElement | null>(null);
  const isImporting = importProgress !== null;

  const handleSelectFile = async (file: File) => {
    if (isImporting) return;
    setImportProgress('解析中…');
    try {
      const sheet = await readKnowledgeXlsxSheet(file);
      setPendingSheet(sheet);
      setColumnMappings(guessDefaultColumnMapping(sheet));
      setActiveGroup('basic');
      setDryRun({ loading: false, result: null });
    } catch (error) {
      showApiError(error, '解析表格失败');
    } finally {
      setImportProgress(null);
      if (importInputRef.current) importInputRef.current.value = '';
    }
  };

  const assignFieldColumn = (target: FixedField, colIndex: number | null) => {
    setColumnMappings((prev) =>
      prev.map((c) =>
        colIndex !== null && c.colIndex === colIndex
          ? { ...c, target }
          : c.target === target
            ? { ...c, target: 'ignore' }
            : c,
      ),
    );
  };

  const resolved = React.useMemo(
    () =>
      pendingSheet?.dataRows.length ? resolveMappedImportRows(pendingSheet, columnMappings) : null,
    [columnMappings, pendingSheet],
  );

  React.useEffect(() => {
    if (!resolved || resolved.ready.length === 0) {
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setDryRun((prev) => ({ ...prev, loading: true }));
      try {
        const result = await mutateImportAsync({
          items: resolved.ready,
          mapped_fields: resolved.mappedFields,
          dry_run: true,
        });
        if (!cancelled) setDryRun({ loading: false, result });
      } catch {
        if (!cancelled) setDryRun({ loading: false, result: null });
      }
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [mutateImportAsync, resolved]);

  const handleConfirmImport = async () => {
    if (!pendingSheet || !resolved || isImporting) return;
    const { ready, failures, mappedFields } = resolved;
    if (ready.length === 0) {
      toast.error(
        failures[0] ? `第 ${failures[0].rowNumber} 行：${failures[0].reason}` : '无有效数据',
      );
      return;
    }
    setImportProgress(`同步 ${ready.length} 条…`);
    try {
      const result = await mutateImportAsync({ items: ready, mapped_fields: mappedFields });
      setPendingSheet(null);
      const allFailures = [
        ...failures.map((item) => ({ row: item.rowNumber, reason: item.reason })),
        ...result.failures.map((item) => ({ row: item.row_number, reason: item.reason })),
      ];
      const okCount = result.created + result.updated + result.unchanged;
      const summary = `新建 ${result.created}，更新 ${result.updated}，无变化 ${result.unchanged}`;
      if (okCount > 0 && allFailures.length === 0)
        toast.success(`已同步 ${okCount} 条（${summary}）`);
      else {
        if (okCount > 0) toast.warning(`导入完成：${summary}，失败 ${allFailures.length}`);
        else toast.error(`导入失败：${allFailures[0]?.reason ?? '无有效数据'}`);
        allFailures.slice(0, 5).forEach((item) => toast.error(`第 ${item.row} 行：${item.reason}`));
        if (allFailures.length > 5) toast.error(`另有 ${allFailures.length - 5} 行失败`);
      }
    } catch (error) {
      showApiError(error, '导入失败');
    } finally {
      setImportProgress(null);
    }
  };

  const sampleByCol = React.useMemo(
    () =>
      pendingSheet
        ? pendingSheet.headers.map(
            (_, col) => pendingSheet.dataRows.find((r) => r.cells[col]?.trim())?.cells[col] ?? '',
          )
        : [],
    [pendingSheet],
  );

  const mappedSet = new Set(
    columnMappings.filter((c) => c.target !== 'ignore').map((c) => c.target),
  );
  const ignoredCols = columnMappings.filter((c) => c.target === 'ignore');
  const currentFields =
    FIELD_GROUPS.find((g) => g.key === activeGroup)?.fields ?? FIELD_GROUPS[0].fields;
  const hasReady = Boolean(resolved && resolved.ready.length > 0);
  const activeDryRun =
    !resolved || resolved.ready.length === 0 ? { loading: false, result: null } : dryRun;
  const dryResult = activeDryRun.result;
  const changeCount = dryResult ? dryResult.created + dryResult.updated : null;
  const noChanges = changeCount === 0 && !activeDryRun.loading;
  const failureCount = (resolved?.failures.length ?? 0) + (dryResult?.failures.length ?? 0);
  const firstFailure = resolved?.failures[0]?.reason ?? dryResult?.failures[0]?.reason;
  const ignoredText = ignoredCols.map((c) => c.header).join('、');

  return (
    <>
      <input
        ref={importInputRef}
        type="file"
        accept={XLSX_ACCEPT}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleSelectFile(f);
        }}
      />
      <Tooltip title="上传 Excel 批量导入或按业务编号同步更新" side="bottom">
        <Button
          type="button"
          variant="ghost"
          size="none"
          disabled={isImporting}
          onClick={() => importInputRef.current?.click()}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-[6px] px-2.5 py-1.5 text-[12.5px] font-medium text-text-muted transition-colors hover:bg-black/[0.04] hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
        >
          {importProgress ? (
            <Spinner size="sm" />
          ) : (
            <Upload className="h-3.5 w-3.5" strokeWidth={1.8} />
          )}
          {importProgress ?? '批量导入'}
        </Button>
      </Tooltip>

      <Dialog
        open={pendingSheet !== null}
        onOpenChange={(open) => {
          if (!open && !isImporting) setPendingSheet(null);
        }}
      >
        <DialogContent className="flex max-w-[min(860px,calc(100vw-48px))] flex-col gap-4 overflow-hidden">
          <DialogHeader className="space-y-1">
            <DialogTitle className="text-[18px] font-semibold tracking-tight text-foreground">
              导入知识
            </DialogTitle>
            <DialogDescription className="text-[13px]">
              确认表格列与系统字段的对应关系
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl
              size="sm"
              value={activeGroup}
              onChange={setActiveGroup}
              options={FIELD_GROUPS.map((g) => ({
                value: g.key,
                label: g.label,
                suffix: (
                  <span className="text-[11px] font-normal tabular-nums opacity-60">
                    {g.fields.filter(([t]) => mappedSet.has(t)).length}/{g.fields.length}
                  </span>
                ),
              }))}
            />
            {pendingSheet && (
              <Tooltip title="点击重新选择文件">
                <Button
                  type="button"
                  variant="outline"
                  size="none"
                  disabled={isImporting}
                  onClick={() => importInputRef.current?.click()}
                  className="inline-flex h-8 max-w-[320px] cursor-pointer items-center gap-1.5 rounded-lg border border-border/70 bg-white px-2.5 text-xs font-medium text-text-muted shadow-none transition-colors hover:border-interaction-border hover:bg-white hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-primary" />
                  <span className="truncate">{pendingSheet.fileName}</span>
                  <span className="shrink-0 text-text-muted/50">·</span>
                  <span className="shrink-0 tabular-nums">{pendingSheet.dataRows.length} 条</span>
                </Button>
              </Tooltip>
            )}
          </div>

          <div className="min-h-[404px] overflow-hidden rounded-xl border border-border/70 bg-white">
            <Table className="table-fixed">
              <TableHeader>
                <TableRow className="border-0 hover:bg-transparent">
                  <TableHead className="w-[140px] border-b border-border/60 pl-5 pr-2">
                    系统字段
                  </TableHead>
                  <TableHead className="w-[28px] border-b border-border/60 px-0" />
                  <TableHead className="w-[224px] border-b border-border/60 px-3">表格列</TableHead>
                  <TableHead className="border-b border-border/60 pl-3 pr-5">样例预览</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {currentFields.map(([target, label, tip]) => {
                  const matched = columnMappings.find((c) => c.target === target);
                  const rawSample = matched ? sampleByCol[matched.colIndex] || '' : '';
                  const sampleText =
                    target === 'related_links'
                      ? parseRelatedLinksCell(rawSample).map(getRelatedLinkDisplayText).join(' · ')
                      : rawSample.replace(/\s+/g, ' ');

                  return (
                    <TableRow
                      key={target}
                      className="group/row border-b border-border/50 last:border-b-0"
                    >
                      <TableCell className="whitespace-nowrap py-2.5 pl-5 pr-2">
                        <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                          {label}
                          {tip && (
                            <Tooltip title={tip}>
                              <span className="inline-flex cursor-help text-text-muted/60 hover:text-text-muted">
                                <CircleHelp className="h-3.5 w-3.5" />
                              </span>
                            </Tooltip>
                          )}
                        </span>
                      </TableCell>
                      <TableCell className="px-0 py-2.5 text-center text-text-muted/45">
                        <ArrowRight className="mx-auto h-3.5 w-3.5" />
                      </TableCell>
                      <TableCell className="px-3 py-2">
                        <div className="flex items-center gap-1.5">
                          <Select
                            value={matched ? String(matched.colIndex) : ''}
                            onValueChange={(v) => assignFieldColumn(target, v ? Number(v) : null)}
                            disabled={isImporting}
                          >
                            <SelectTrigger
                              className={cn(
                                'h-9 w-[184px] text-left text-sm',
                                !matched && 'text-text-muted',
                              )}
                            >
                              <SelectValue placeholder="不导入" />
                            </SelectTrigger>
                            <SelectContent className="max-h-72">
                              {matched && (
                                <SelectItem value={String(matched.colIndex)} className="text-sm">
                                  {matched.header}
                                </SelectItem>
                              )}
                              {ignoredCols.map((col) => (
                                <SelectItem
                                  key={col.colIndex}
                                  value={String(col.colIndex)}
                                  className="text-sm"
                                >
                                  {col.header}
                                </SelectItem>
                              ))}
                              {ignoredCols.length === 0 && (
                                <div className="py-2 pl-4 pr-3 text-sm text-text-muted">
                                  {matched ? '暂无其他可用列' : '暂无可用列'}
                                </div>
                              )}
                            </SelectContent>
                          </Select>
                          {matched && (
                            <Tooltip title="清空此映射">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                disabled={isImporting}
                                aria-label={`清空${label}映射`}
                                onClick={() => assignFieldColumn(target, null)}
                                className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-text-muted/45 opacity-0 transition-all group-hover/row:opacity-100 hover:bg-muted hover:text-destructive focus-visible:opacity-100"
                              >
                                <X className="h-3.5 w-3.5" />
                              </Button>
                            </Tooltip>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="py-2.5 pl-3 pr-5">
                        {sampleText ? (
                          <Tooltip
                            title={
                              sampleText.length > 24 ? (
                                <span className="block max-w-sm break-words leading-relaxed">
                                  {sampleText}
                                </span>
                              ) : undefined
                            }
                          >
                            <div className="truncate text-sm text-text-muted">{sampleText}</div>
                          </Tooltip>
                        ) : (
                          <span className="text-text-muted/40">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {ignoredCols.length > 0 && (
            <Tooltip title={<span className="block max-w-sm break-words">{ignoredText}</span>}>
              <div className="-mt-1 truncate text-xs text-text-muted">
                未导入列（{ignoredCols.length}）：{ignoredText}
              </div>
            </Tooltip>
          )}

          <DialogFooter className="items-center justify-between gap-3 sm:justify-between">
            <div className="flex min-w-0 items-center gap-2 text-sm text-text-muted">
              {activeDryRun.loading ? (
                <span className="inline-flex items-center gap-1.5">
                  <Spinner size="sm" />
                  正在预检变更…
                </span>
              ) : dryResult && hasReady ? (
                <span className="truncate tabular-nums">
                  预计：新增{' '}
                  <span className={cn(dryResult.created > 0 && 'font-semibold text-foreground')}>
                    {dryResult.created}
                  </span>
                  {' · '}更新{' '}
                  <span className={cn(dryResult.updated > 0 && 'font-semibold text-foreground')}>
                    {dryResult.updated}
                  </span>
                  {' · '}无变化 <span>{dryResult.unchanged}</span>
                  {failureCount > 0 && (
                    <Tooltip title={firstFailure}>
                      <span className="ml-2 cursor-help font-medium text-destructive">
                        · 异常 {failureCount} 行
                      </span>
                    </Tooltip>
                  )}
                </span>
              ) : null}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isImporting}
                onClick={() => setPendingSheet(null)}
              >
                取消
              </Button>
              <Button
                type="button"
                disabled={
                  isImporting || activeDryRun.loading || !pendingSheet || !hasReady || noChanges
                }
                onClick={() => void handleConfirmImport()}
              >
                {isImporting
                  ? importProgress
                  : noChanges
                    ? '无需导入'
                    : `同步 ${changeCount ?? pendingSheet?.dataRows.length ?? 0} 条`}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
