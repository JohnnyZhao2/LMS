import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Check, ChevronDown, Circle, Link as LinkIcon, Plus, Trash2, X } from 'lucide-react';

import { TagAssignmentSection } from '@/components/tags/tag-assignment-section';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollContainer } from '@/components/ui/scroll-container';
import { SearchInput } from '@/components/ui/search-input';
import { Tooltip } from '@/components/ui/tooltip';
import dayjs from '@/lib/dayjs';
import { formatStepsDisplayHtml, parseMultiValueExtraField } from '@/lib/knowledge-content';
import { cn } from '@/lib/utils';
import type { SimpleTag } from '@/types/common';
import type { KnowledgeDetailEditor } from '../../hooks/use-knowledge-detail-editor';
import { getRelatedLinkDisplayText } from '../../utils/related-links';
import { GHOST_ICON_BTN_CLASS, RelatedLinksEditor, UNDERLINE_INPUT_CLASS } from '../shared/related-links-editor';
import { SpacePickerList } from '../shared/space-picker-list';
import { StepsEditor } from '../shared/steps-editor';

export const SIDE_PANEL_SHELL_CLASS =
  'relative flex w-[clamp(320px,20.5vw,390px)] shrink-0 flex-col overflow-hidden bg-[#eef2f6] shadow-[0_10px_24px_rgba(21,38,61,0.08)] max-[1360px]:w-[340px] max-[1100px]:w-[310px] max-[860px]:max-h-[min(340px,44dvh)] max-[860px]:w-full';
export const SIDE_PANEL_HEADER_BG_CLASS = 'bg-[linear-gradient(160deg,#dce4ee_0%,#eef0f3_100%)]';
const SECTION_LABEL_CLASS = 'm-0 mb-[8px] text-[12px] font-semibold tracking-[0.04em] text-[#7d8b9a]';
const SECTION_HEADER_CLASS = 'mb-[6px] flex items-center justify-between gap-3';
const SECTION_HOVER_ACTIONS_CLASS =
  'flex items-center gap-1.5 opacity-0 transition-opacity duration-150 group-hover/section:opacity-100 group-focus-within/section:opacity-100';
const SECTION_ADD_BTN_CLASS = cn(GHOST_ICON_BTN_CLASS, 'h-[20px] w-[20px] shrink-0');
const RELATED_LINK_CLASS =
  'flex min-w-0 items-center gap-2 text-[13.5px] text-[#556476] no-underline transition-colors duration-150 ease-in-out hover:text-[#e85d2a]';
const CIRCLE_ACTION_BTN_CLASS =
  'inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-0 bg-white p-0 font-inherit text-[#9aa0aa] shadow-[0_1px_4px_rgba(15,23,42,0.06)] transition-all duration-150 hover:text-[#555]';

function relTime(dateStr: string): string {
  const d = Math.floor((Date.now() - new Date(dateStr).getTime()) / 86400000);
  if (d === 0) return '今天';
  if (d === 1) return '昨天';
  return d < 30 ? `${d} 天前` : `${Math.floor(d / 30)} 个月前`;
}

function useAutoResizeTextarea(ref: RefObject<HTMLTextAreaElement | null>, dep: string | number | undefined) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const resize = () => {
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, dep]);
}

interface KnowledgeDetailSidePanelProps {
  editor: KnowledgeDetailEditor;
  spaces: SimpleTag[];
  canUpdateKnowledge: boolean;
  canDeleteKnowledge: boolean;
  shouldShowSystemTagsSection: boolean;
  isFocusMode: boolean;
  learningAction: ReactNode;
  relatedLinksSectionRef: RefObject<HTMLDivElement | null>;
  onSelectKnowledge?: (id: number) => void;
  onDelete?: () => void;
  className?: string;
}

export const KnowledgeDetailSidePanel: React.FC<KnowledgeDetailSidePanelProps> = ({
  editor,
  spaces,
  canUpdateKnowledge,
  canDeleteKnowledge,
  shouldShowSystemTagsSection,
  isFocusMode,
  learningAction,
  relatedLinksSectionRef,
  onSelectKnowledge,
  onDelete,
  className,
}) => {
  const { knowledge, activeTitle, activeSummary, activeContent, activeTags, activeExternalDocUrl, activeRelatedLinks } = editor;
  const activeExternalKey = knowledge?.external_key ?? '';
  const supplementFields = [
    { label: '风险级别', value: knowledge?.risk_level ?? '' },
    { label: '所需授权', value: knowledge?.required_auth ?? '' },
    { label: '负责人', value: knowledge?.owner ?? '' },
  ].filter((f) => f.value.trim());

  const [docUrlEditing, setDocUrlEditing] = useState(false);
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [dirFilter, setDirFilter] = useState('');
  const [titleTruncated, setTitleTruncated] = useState(false);
  const [titleFocused, setTitleFocused] = useState(false);
  const titleElRef = useRef<HTMLInputElement | HTMLHeadingElement | null>(null);
  const summaryTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setDocUrlEditing(false);
    setDirectoryOpen(false);
    setDirFilter('');
    setTitleFocused(false);
  }, [knowledge?.id]);

  useLayoutEffect(() => {
    const el = titleElRef.current;
    setTitleTruncated(Boolean(el && el.scrollWidth > el.clientWidth));
  }, [knowledge?.id, activeTitle, canUpdateKnowledge]);

  useAutoResizeTextarea(summaryTextareaRef, `${knowledge?.id}:${activeSummary}`);

  const docSiblings = knowledge?.doc_siblings ?? [];
  const hasDocSiblings = docSiblings.length > 1 && Boolean(onSelectKnowledge);

  const groupedDirectory = useMemo(() => {
    const q = dirFilter.trim().toLowerCase();
    const map = new Map<string, typeof docSiblings>();
    for (const item of docSiblings) {
      if (q && !item.title.toLowerCase().includes(q) && !(item.section ?? '').toLowerCase().includes(q)) continue;
      const key = (item.section || '').trim();
      const bucket = map.get(key);
      if (bucket) bucket.push(item);
      else map.set(key, [item]);
    }
    return Array.from(map.entries());
  }, [dirFilter, docSiblings]);
  const showDirectoryGroupHeaders = groupedDirectory.length > 1 || Boolean(groupedDirectory[0]?.[0]);

  if (!knowledge) return null;

  const hasDocUrl = Boolean(activeExternalDocUrl.trim());
  const showSaveActions = canUpdateKnowledge && (editor.isCreateMode || editor.hasChanges);
  const showFooter = Boolean(showSaveActions || learningAction || canUpdateKnowledge || canDeleteKnowledge);
  const authorName = knowledge.updated_by_name || knowledge.created_by_name;

  const spaceSwitchButton = (
    <Popover open={editor.showSpaceTags} onOpenChange={editor.setShowSpaceTags}>
      <Tooltip title="切换空间">
        <PopoverTrigger asChild>
          <button type="button" className={CIRCLE_ACTION_BTN_CLASS} aria-label="切换空间">
            <Circle className="h-[17px] w-[17px]" strokeWidth={1.8} />
          </button>
        </PopoverTrigger>
      </Tooltip>
      <PopoverContent
        side="top"
        align="center"
        sideOffset={10}
        className="w-[280px] overflow-hidden rounded-[6px] border-0 bg-white p-0 shadow-[0_-4px_28px_rgba(0,0,0,0.13)]"
      >
        <SpacePickerList
          spaces={spaces}
          selectedSpaceId={editor.activeSpaceTagId}
          disabled={editor.isSaving}
          onSelect={(spaceId) => { if (spaceId !== null) void editor.selectSpaceTag(spaceId); }}
        />
      </PopoverContent>
    </Popover>
  );

  return (
    <div className={cn(SIDE_PANEL_SHELL_CLASS, isFocusMode ? 'rounded-none' : 'rounded-[6px]', className)}>
      <div className={cn(SIDE_PANEL_HEADER_BG_CLASS, 'relative shrink-0 px-6 pt-5 pb-3.5')}>
        <Tooltip
          title={titleTruncated && !titleFocused && activeTitle ? <span className="block max-w-xs break-words leading-relaxed">{activeTitle}</span> : undefined}
          side="bottom"
        >
          {canUpdateKnowledge ? (
            <input
              ref={(el) => { titleElRef.current = el; }}
              type="text"
              value={activeTitle}
              onChange={(e) => editor.setTitle(e.target.value)}
              onFocus={() => setTitleFocused(true)}
              onBlur={() => { setTitleFocused(false); editor.blurTitle(); }}
              onPointerEnter={() => { const el = titleElRef.current; if (el) setTitleTruncated(el.scrollWidth > el.clientWidth); }}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
              placeholder="标题"
              className="block w-full truncate border-0 bg-transparent p-0 font-inherit text-[20px] leading-[1.38] font-medium text-[#465566] outline-none placeholder:text-[#b4bcc6]"
            />
          ) : (
            <h2
              ref={(el) => { titleElRef.current = el; }}
              onPointerEnter={() => { const el = titleElRef.current; if (el) setTitleTruncated(el.scrollWidth > el.clientWidth); }}
              className="m-0 truncate text-[20px] leading-[1.38] font-medium text-[#465566]"
            >
              {activeTitle || '未命名知识'}
            </h2>
          )}
        </Tooltip>

        <div className="mt-2.5 flex items-center justify-between gap-2">
          {editor.isCreateMode || knowledge.id <= 0 ? (
            <div className="text-[12.5px] text-[#94a0ae]">新建</div>
          ) : (
            <div className="flex min-w-0 flex-wrap items-center gap-[5px] text-[12.5px] leading-[1.4] text-[#94a0ae]">
              {activeExternalKey ? (
                <>
                  <span className="font-mono text-[11.5px] font-medium text-[#64748b]">{activeExternalKey}</span>
                  <span className="text-[#c0c8d2]" aria-hidden="true">·</span>
                </>
              ) : null}
              {authorName ? (
                <>
                  <Tooltip title={authorName} side="bottom">
                    <span className="max-w-[96px] truncate">{authorName}</span>
                  </Tooltip>
                  <span className="text-[#c0c8d2]" aria-hidden="true">·</span>
                </>
              ) : null}
              <Tooltip title={`更新于 ${dayjs(knowledge.updated_at).format('YYYY-MM-DD HH:mm')}`} side="bottom">
                <span>{relTime(knowledge.updated_at)}</span>
              </Tooltip>
              <span className="text-[#c0c8d2]" aria-hidden="true">·</span>
              <span>{knowledge.view_count ?? 0} 次阅读</span>
            </div>
          )}

          {hasDocSiblings && (
            <Popover open={directoryOpen} onOpenChange={setDirectoryOpen}>
              <Tooltip title={`查看同文档关联场景（共 ${docSiblings.length} 条）`} side="bottom">
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className={cn(
                      'inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-full border-0 bg-transparent px-2 text-[12px] leading-none font-medium text-[#5c6b7c] transition-all hover:bg-black/[0.05] hover:text-[#2c3846]',
                      directoryOpen && 'bg-white text-[#2c3846] shadow-[0_1px_4px_rgba(15,23,42,0.08)] hover:bg-white',
                    )}
                  >
                    <span>同文档 · {docSiblings.length}</span>
                    <ChevronDown className={cn('h-3 w-3 text-[#8a96a5] transition-transform duration-150', directoryOpen && 'rotate-180 text-[#334155]')} strokeWidth={2} />
                  </button>
                </PopoverTrigger>
              </Tooltip>
              <PopoverContent
                align="end"
                sideOffset={8}
                className="flex max-h-[58vh] w-[300px] flex-col overflow-hidden rounded-[10px] border border-black/[0.08] bg-white/[0.97] p-0 shadow-[0_14px_38px_rgba(15,23,42,0.16)] backdrop-blur-md"
              >
                {docSiblings.length > 6 && (
                  <div className="shrink-0 px-3 pt-3 pb-1.5">
                    <SearchInput
                      value={dirFilter}
                      onChange={setDirFilter}
                      onClear={() => setDirFilter('')}
                      placeholder={`在 ${docSiblings.length} 条同文档场景中筛选…`}
                      inputClassName="h-8 rounded-[7px] border-black/[0.08] bg-[#f6f8fb] text-[13px] focus-visible:border-primary/50 focus-visible:bg-white focus-visible:ring-0"
                    />
                  </div>
                )}
                <ScrollContainer className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
                  {groupedDirectory.length === 0 ? (
                    <div className="py-8 text-center text-[12.5px] text-[#9aa3af]">无匹配场景</div>
                  ) : (
                    <div className="space-y-2.5">
                      {groupedDirectory.map(([sec, rows]) => (
                        <div key={sec || 'default'}>
                          {showDirectoryGroupHeaders && (
                            <div className="mb-1 px-2.5 text-[11px] font-semibold text-[#8f9aa8]">
                              {sec || '同文档关联场景'} · {rows.length}
                            </div>
                          )}
                          <div className="space-y-0.5">
                            {rows.map((row) => {
                              const isCurrent = row.id === knowledge?.id;
                              return (
                                <button
                                  key={row.id}
                                  type="button"
                                  onClick={() => { setDirectoryOpen(false); onSelectKnowledge?.(row.id); }}
                                  className={cn(
                                    'flex w-full cursor-pointer items-start justify-between gap-2 rounded-[7px] border-0 px-2.5 py-2 text-left text-[13px] leading-[1.45] transition-colors',
                                    isCurrent ? 'bg-[#eef2f6] font-medium text-[#1f2937]' : 'bg-transparent text-[#4b5868] hover:bg-[#f4f6f9]',
                                  )}
                                >
                                  <span className="min-w-0 flex-1 break-words">{row.title}</span>
                                  {isCurrent && <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e87040]" strokeWidth={2.2} />}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </ScrollContainer>
              </PopoverContent>
            </Popover>
          )}
        </div>
      </div>

      <ScrollContainer className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 pt-3.5 pb-4">
        {(canUpdateKnowledge || hasDocUrl) && (
          <div className="group/section">
            <div className={SECTION_HEADER_CLASS}>
              <p className={cn(SECTION_LABEL_CLASS, 'mb-0')}>文档链接</p>
            </div>

            {canUpdateKnowledge && docUrlEditing ? (
              <div className="flex items-center gap-[6px]">
                <input
                  value={activeExternalDocUrl}
                  onChange={(e) => editor.setExternalDocUrl(e.target.value)}
                  onBlur={() => { editor.blurExternalDocUrl(); setDocUrlEditing(false); }}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
                  placeholder="https://..."
                  className={cn(UNDERLINE_INPUT_CLASS, 'flex-1')}
                  autoFocus
                />
                <Tooltip title="移除文档链接">
                  <button
                    type="button"
                    className={cn(GHOST_ICON_BTN_CLASS, 'h-7 w-7')}
                    aria-label="移除文档链接"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => { setDocUrlEditing(false); editor.clearExternalDocUrl(); }}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Tooltip>
              </div>
            ) : hasDocUrl ? (
              canUpdateKnowledge ? (
                <Tooltip title={<span className="block max-w-xs break-all">{activeExternalDocUrl}</span>}>
                  <button
                    type="button"
                    onClick={() => { editor.setExternalDocUrl(activeExternalDocUrl); setDocUrlEditing(true); }}
                    className={cn(RELATED_LINK_CLASS, 'w-full cursor-pointer border-0 bg-transparent p-0 text-left font-inherit')}
                  >
                    <LinkIcon className="h-[14.5px] w-[14.5px] shrink-0 text-[#9aa3af]" />
                    <span className="min-w-0 truncate text-[13.5px] leading-[1.45] text-inherit">{activeExternalDocUrl}</span>
                  </button>
                </Tooltip>
              ) : (
                <Tooltip title={<span className="block max-w-xs break-all">{activeExternalDocUrl}</span>}>
                  <a
                    href={activeExternalDocUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={RELATED_LINK_CLASS}
                  >
                    <LinkIcon className="h-[14.5px] w-[14.5px] shrink-0 text-[#9aa3af]" />
                    <span className="min-w-0 truncate text-[13.5px] leading-[1.45] text-inherit">{activeExternalDocUrl}</span>
                  </a>
                </Tooltip>
              )
            ) : canUpdateKnowledge ? (
              <button
                type="button"
                onClick={() => { editor.setExternalDocUrl(''); setDocUrlEditing(true); }}
                className="inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-[12.5px] text-[#9aa5b4] transition-colors hover:text-[#465566]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>添加文档链接</span>
              </button>
            ) : null}
          </div>
        )}

        {(canUpdateKnowledge || activeSummary || hasDocUrl) && (
          <div className="relative mt-1 rounded-[6px] border-[1.5px] border-[#dbe2ea] bg-transparent px-4 pt-3.5 pb-3">
            <span className="pointer-events-none absolute -top-[9px] -left-[2px] bg-[#eef2f6] pr-2.5 pb-[3px] text-[12px] leading-none font-medium tracking-[0.06em] text-[#e87c5d]">
              速览
            </span>
            <div className="space-y-3">
              {(canUpdateKnowledge || activeSummary) && (
                <div>
                  <p className="m-0 mb-1 text-[11.5px] font-medium text-[#9aa5b4]">针对故障</p>
                  {canUpdateKnowledge ? (
                    <textarea
                      ref={summaryTextareaRef}
                      rows={1}
                      value={activeSummary}
                      onChange={(e) => editor.setSummary(e.target.value)}
                      onBlur={editor.blurSummary}
                      placeholder="填写针对故障或适用场景…"
                      className="block w-full resize-none overflow-hidden border-0 bg-transparent p-0 font-inherit text-[14px] leading-[1.68] text-[#637182] outline-none placeholder:text-[#b4bcc6]"
                    />
                  ) : (
                    <p className="m-0 text-[14px] leading-[1.68] break-words whitespace-pre-wrap text-[#637182]">
                      {activeSummary}
                    </p>
                  )}
                </div>
              )}

              {hasDocUrl && (
                <div>
                  <p className="m-0 mb-1 text-[11.5px] font-medium text-[#9aa5b4]">步骤摘要</p>
                  {canUpdateKnowledge ? (
                    <StepsEditor
                      value={activeContent}
                      onChange={editor.setContent}
                      onBlur={editor.blurContent}
                      minHeight={28}
                      editorClassName="text-[14px] leading-[1.72] text-[#637182] [&_b]:font-semibold [&_b]:text-[#3c4a5a] [&_strong]:font-semibold [&_strong]:text-[#3c4a5a]"
                    />
                  ) : activeContent ? (
                    <div
                      className="card-rich text-[14px] leading-[1.72] text-[#637182] break-words whitespace-pre-wrap"
                      dangerouslySetInnerHTML={{ __html: formatStepsDisplayHtml(activeContent) }}
                    />
                  ) : (
                    <p className="m-0 text-[13px] leading-[1.5] text-[#9aa3af]">暂无</p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {shouldShowSystemTagsSection && (
          <div className="group/section">
            <TagAssignmentSection
              applicableTo="knowledge"
              title="标签"
              canEdit={canUpdateKnowledge}
              selectedTags={activeTags}
              expanded={editor.showTagInput}
              onExpandedChange={editor.setShowTagInput}
              onAdd={editor.addTag}
              onRemove={editor.removeTag}
              className="mb-0"
              labelClassName={cn(SECTION_LABEL_CLASS, 'mb-0')}
              headerClassName="mb-[2px] flex items-center justify-between gap-3"
              addButtonClassName={cn(SECTION_ADD_BTN_CLASS, activeTags.length > 0 ? 'opacity-0 transition-opacity duration-150 group-hover/section:opacity-100 group-focus-within/section:opacity-100' : 'opacity-70 hover:opacity-100')}
              tagsWrapClassName="flex flex-wrap items-center gap-[6px]"
              tagClassName="inline-flex max-w-full items-center gap-[5px] rounded-full bg-[#e2e7ee] px-3 py-[5.5px] text-[12.5px] leading-[1.2] text-[#566577]"
            />
          </div>
        )}

        {supplementFields.length > 0 && (
          <div>
            <p className={SECTION_LABEL_CLASS}>补充信息</p>
            <dl className="m-0 space-y-2">
              {supplementFields.map((field) => {
                const multiItems = parseMultiValueExtraField(field.value);
                const riskDotColor = field.label === '风险级别'
                  ? (field.value.includes('高') ? '#e5484d' : field.value.includes('中') ? '#e59500' : field.value.includes('低') ? '#2ea043' : null)
                  : null;
                return (
                  <div key={field.label} className="grid grid-cols-[64px_minmax(0,1fr)] items-baseline gap-3">
                    <dt className="truncate text-[12.5px] leading-[1.5] text-[#95a0ae]">{field.label}</dt>
                    <dd className="m-0 flex items-center gap-1.5 text-[13px] leading-[1.5] break-words text-[#566577]">
                      {riskDotColor && <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: riskDotColor }} />}
                      <span>{multiItems ? multiItems.join(' · ') : field.value}</span>
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        )}

        {(canUpdateKnowledge || activeRelatedLinks.length > 0) && (
          <div className="group/section" ref={relatedLinksSectionRef}>
            <div className={SECTION_HEADER_CLASS}>
              <p className={cn(SECTION_LABEL_CLASS, 'mb-0')}>相关链接</p>
              {canUpdateKnowledge && (activeRelatedLinks.length > 0 || editor.editingLinks) && (
                <div className={cn(SECTION_HOVER_ACTIONS_CLASS, editor.editingLinks && 'opacity-100')}>
                  <button
                    type="button"
                    onClick={() => (editor.editingLinks ? editor.addRelatedLink() : editor.openRelatedLinksEditor(false))}
                    className={SECTION_ADD_BTN_CLASS}
                    aria-label="添加相关链接"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            {canUpdateKnowledge && editor.editingLinks ? (
              <RelatedLinksEditor
                links={activeRelatedLinks}
                onChange={editor.changeRelatedLink}
                onRemove={editor.removeRelatedLink}
                onSubmit={editor.blurRelatedLinks}
                titlePlaceholder="链接名称"
                urlPlaceholder="https://..."
              />
            ) : activeRelatedLinks.length > 0 ? (
              <div className="flex flex-col gap-2">
                {activeRelatedLinks.map((link, index) => (
                  <a
                    key={`detail-link-view-${index}`}
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                    className={RELATED_LINK_CLASS}
                  >
                    <LinkIcon className="h-[14.5px] w-[14.5px] shrink-0 text-[#9aa3af]" />
                    <span className="min-w-0 truncate text-[13.5px] leading-[1.45] text-inherit">{getRelatedLinkDisplayText(link)}</span>
                  </a>
                ))}
              </div>
            ) : canUpdateKnowledge ? (
              <button
                type="button"
                onClick={() => editor.openRelatedLinksEditor(true)}
                className="inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-[12.5px] text-[#9aa5b4] transition-colors hover:text-[#465566]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>添加相关链接</span>
              </button>
            ) : null}
          </div>
        )}

        <div className="flex-1" />
      </ScrollContainer>

      {showFooter && (
        <div className="flex shrink-0 items-center justify-center px-6 pt-3 pb-5">
          {showSaveActions ? (
            <div className="flex items-center gap-7 max-[860px]:gap-[18px]">
              {spaceSwitchButton}
              <Tooltip title={editor.isCreateMode ? '取消' : '取消编辑'}>
                <button
                  type="button"
                  onClick={editor.cancelOrClose}
                  disabled={editor.isSaving}
                  className={cn(CIRCLE_ACTION_BTN_CLASS, 'text-[#9aa3af]')}
                  aria-label={editor.isCreateMode ? '取消' : '取消编辑'}
                >
                  <X className="h-[17px] w-[17px]" strokeWidth={1.9} />
                </button>
              </Tooltip>
              <Tooltip title={editor.isSaving ? '保存中…' : '保存'}>
                <button
                  type="button"
                  onClick={() => { void editor.save(); }}
                  disabled={!editor.hasChanges || editor.isSaving}
                  className={cn(CIRCLE_ACTION_BTN_CLASS, 'text-[#9aa3af] disabled:cursor-not-allowed disabled:opacity-50')}
                  aria-label={editor.isSaving ? '保存中…' : '保存'}
                >
                  <Check className="h-[17px] w-[17px]" strokeWidth={1.9} />
                </button>
              </Tooltip>
            </div>
          ) : learningAction ? (
            <div className="flex w-full items-center justify-center">{learningAction}</div>
          ) : (
            <div className="flex items-center gap-7 max-[860px]:gap-[18px]">
              {canUpdateKnowledge && spaceSwitchButton}
              {canDeleteKnowledge && (
                <Tooltip title="删除">
                  <button type="button" onClick={onDelete} className={cn(CIRCLE_ACTION_BTN_CLASS, 'hover:text-[#e44]')} aria-label="删除">
                    <Trash2 className="h-[17px] w-[17px]" />
                  </button>
                </Tooltip>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
