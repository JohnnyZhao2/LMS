import * as React from 'react';

import {
  XlsxImportDialog,
  type XlsxImportFieldGroup,
} from '@/components/common/xlsx-import-dialog';
import {
  useBulkImportKnowledge,
  type KnowledgeBulkImportItem,
} from '@/features/knowledge/api/knowledge';
import {
  guessDefaultColumnMapping,
  parseRelatedLinksCell,
  resolveMappedImportRows,
  type KnowledgeFixedField,
} from '@/features/knowledge/utils/import-knowledge-xlsx';
import { getRelatedLinkDisplayText } from '@/features/knowledge/utils/related-links';

const FIELD_GROUPS: XlsxImportFieldGroup<KnowledgeFixedField>[] = [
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

  const handleImport = React.useCallback(
    ({
      items,
      mappedFields,
      dryRun,
    }: {
      items: KnowledgeBulkImportItem[];
      mappedFields?: string[];
      dryRun?: boolean;
    }) =>
      mutateImportAsync({
        items,
        mapped_fields: mappedFields,
        ...(dryRun ? { dry_run: true } : {}),
      }),
    [mutateImportAsync],
  );

  const formatSample = React.useCallback(
    (target: KnowledgeFixedField, rawSample: string) =>
      target === 'related_links'
        ? parseRelatedLinksCell(rawSample).map(getRelatedLinkDisplayText).join(' · ')
        : rawSample.replace(/\s+/g, ' '),
    [],
  );

  return (
    <XlsxImportDialog<KnowledgeFixedField, KnowledgeBulkImportItem>
      title="导入知识"
      triggerTooltip="上传 Excel 批量导入或按业务编号同步更新"
      summaryMode="sync"
      fieldGroups={FIELD_GROUPS}
      guessMapping={guessDefaultColumnMapping}
      resolveRows={resolveMappedImportRows}
      formatSample={formatSample}
      onImport={handleImport}
    />
  );
};
