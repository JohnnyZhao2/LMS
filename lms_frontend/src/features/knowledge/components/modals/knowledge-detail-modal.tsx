import { useCallback, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpRight,
  Check,
  CheckCircle,
  Eye,
  Link2,
  PanelRightClose,
  PanelRightOpen,
  PencilLine,
} from 'lucide-react';

import { useTags } from '@/api/tags';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip } from '@/components/ui/tooltip';
import { useWorkbench } from '@/hooks/use-workbench';
import { useAuth } from '@/lib/auth';
import {
  buildDocUrl,
  formatStepsDisplayHtml,
  KNOWLEDGE_STEPS_CONTENT_CLASSNAME,
} from '@/lib/knowledge-content';
import { cn } from '@/lib/utils';
import { showApiError } from '@/lib/error-handler';
import { useKnowledgeDetailEditor } from '@/features/knowledge/hooks/use-knowledge-detail-editor';
import { useKnowledgeModalInteractions } from '@/features/knowledge/hooks/use-knowledge-modal-interactions';
import { FocusOrbIcon } from '@/features/knowledge/components/shared/focus-icon';
import { StepsEditor } from '@/features/knowledge/components/shared/steps-editor';
import {
  KnowledgeDetailSidePanel,
  SIDE_PANEL_HEADER_BG_CLASS,
  SIDE_PANEL_SHELL_CLASS,
} from './knowledge-detail-side-panel';

const IFRAME_MODE_BTN_CLASS =
  'inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-0 bg-[#f1f5f9]/90 p-0 text-[#64748b] transition-colors duration-150 hover:bg-[#e2e8f0]/90 hover:text-[#1e293b]';

export type KnowledgeLearning = {
  isCompleted: boolean;
  isMarking?: boolean;
  onMarkLearned: () => void | Promise<void>;
};

interface KnowledgeDetailModalProps {
  knowledgeId?: number;
  /** 打开时直接全屏专注（仍是同一弹窗） */
  startInFocus?: boolean;
  previewOnly?: boolean;
  initialTitle?: string;
  initialContent?: string;
  initialExternalDocUrl?: string;
  initialSpaceTagId?: number;
  taskKnowledgeId?: number;
  learning?: KnowledgeLearning;
  onClose: () => void;
  onCreated?: (id: number) => void;
  onSelectKnowledge?: (id: number) => void;
  onDelete?: (id: number) => void;
}

export const KnowledgeDetailModal: React.FC<KnowledgeDetailModalProps> = ({
  knowledgeId,
  startInFocus = false,
  previewOnly = false,
  initialTitle = '',
  initialContent = '',
  initialExternalDocUrl = '',
  initialSpaceTagId,
  taskKnowledgeId,
  learning,
  onClose,
  onCreated,
  onSelectKnowledge,
  onDelete,
}) => {
  const { hasCapability } = useAuth();
  const workbench = useWorkbench();
  const { data: spaces = [] } = useTags({ tag_type: 'SPACE' });
  const relatedLinksSectionRef = useRef<HTMLDivElement | null>(null);
  const editor = useKnowledgeDetailEditor({
    knowledgeId,
    taskKnowledgeId,
    initialTitle,
    initialContent,
    initialExternalDocUrl,
    initialSpaceTagId,
    spaces,
    relatedLinksSectionRef,
    onClose,
    onCreated,
  });

  const isStudent = workbench === 'learn';
  const canUpdateKnowledge =
    !previewOnly &&
    workbench === 'manage' &&
    (editor.isCreateMode
      ? hasCapability('knowledge.add_knowledge')
      : hasCapability('knowledge.change_knowledge'));
  const canDeleteKnowledge =
    !previewOnly &&
    workbench === 'manage' &&
    !editor.isCreateMode &&
    hasCapability('knowledge.delete_knowledge');
  const shouldShowSystemTagsSection = !isStudent || editor.activeTags.length > 0;

  const [isFocusMode, setIsFocusMode] = useState(startInFocus);
  const [iframeEditMode, setIframeEditMode] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [docUrlOpen, setDocUrlOpen] = useState(false);
  const [docUrlDraft, setDocUrlDraft] = useState('');
  const [prevKnowledgeId, setPrevKnowledgeId] = useState(knowledgeId);

  if (knowledgeId !== prevKnowledgeId) {
    setPrevKnowledgeId(knowledgeId);
    setDocUrlOpen(false);
    setIframeEditMode(false);
  }

  const isDocUrlDirty = docUrlDraft.trim() !== editor.activeExternalDocUrl.trim();

  const commitDocUrl = () => {
    setDocUrlOpen(false);
    if (!docUrlDraft.trim()) setIframeEditMode(false);
    editor.commitExternalDocUrl(docUrlDraft);
  };

  useKnowledgeModalInteractions({
    onEscape: () => {
      if (docUrlOpen) {
        setDocUrlOpen(false);
      } else if (editor.showSpaceTags) {
        editor.setShowSpaceTags(false);
      } else if (isFocusMode) {
        setIsFocusMode(false);
      } else if (!editor.isCreateMode && editor.hasChanges) {
        editor.cancelEdit();
      } else {
        onClose();
      }
    },
    onSubmit: () => {
      if (editor.isCreateMode || editor.hasChanges) {
        void editor.save();
      }
    },
  });

  const handleComplete = useCallback(async () => {
    if (!learning) return;
    try {
      await learning.onMarkLearned();
    } catch (error) {
      showApiError(error, '操作失败，请稍后重试');
    }
  }, [learning]);

  const learningAction = (() => {
    if (!learning) return null;
    if (learning.isCompleted) {
      return (
        <div className="flex min-w-[108px] items-center justify-center gap-2 rounded-[6px] border-0 bg-[#e0f5e0] px-3 py-[10px] text-[13px] font-semibold text-[#2d8a2d]">
          <CheckCircle className="h-[14px] w-[14px]" />
          已学习
        </div>
      );
    }
    return (
      <Button
        type="button"
        variant="default"
        size="none"
        onClick={() => {
          void handleComplete();
        }}
        disabled={learning.isMarking}
        className="inline-flex w-[min(100%,156px)] cursor-pointer items-center justify-center gap-2 rounded-[6px] border-0 bg-[#e8793a] px-3 py-[10px] font-inherit text-[13px] font-semibold text-white shadow-none transition-[background-color,opacity] duration-180 ease-in-out hover:shadow-none hover:not-disabled:bg-[#d66b2e] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {learning.isMarking ? '处理中…' : '标记已学习'}
      </Button>
    );
  })();

  const iframeSrc = buildDocUrl(editor.activeExternalDocUrl, iframeEditMode ? 'edit' : 'view');
  // 同文档兄弟知识切换时保持 iframe 实例存活不重刷
  const iframeKey = `${editor.knowledge?.external_doc_url || iframeSrc}:${iframeEditMode ? 'edit' : 'view'}`;

  const leftPanelBaseClass = cn(
    'flex min-w-0 flex-1 flex-col overflow-hidden bg-white shadow-[0_10px_24px_rgba(21,38,61,0.07)]',
    isFocusMode ? 'rounded-none' : 'rounded-[6px]',
  );

  const modalContent = (
    <div
      className={cn(
        'pointer-events-auto fixed inset-0 z-[45] box-border flex items-center justify-center bg-black/60 [animation:modalFadeIn_0.18s_ease]',
        isFocusMode
          ? 'p-0'
          : 'px-16 py-[52px] max-[1280px]:px-9 max-[1280px]:py-10 max-[860px]:p-3',
      )}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        if (isFocusMode) {
          setIsFocusMode(false);
          return;
        }
        onClose();
      }}
    >
      <div
        className={cn(
          'relative flex max-h-full max-w-full overflow-hidden transition-[width,height,border-radius,padding] duration-[220ms] ease-in-out [animation:modalPopIn_0.22s_cubic-bezier(0.4,0,0.2,1)]',
          isFocusMode
            ? 'h-dvh w-screen gap-0 rounded-none bg-transparent p-0 shadow-none'
            : 'h-[calc(100dvh-104px)] w-[calc(100vw-128px)] gap-2 rounded-[12px] bg-[#f1f3f6] p-2 shadow-[0_40px_100px_rgba(0,0,0,0.35)] max-[1280px]:h-[calc(100dvh-80px)] max-[1280px]:w-[calc(100vw-72px)] max-[860px]:h-[calc(100dvh-24px)] max-[860px]:w-full max-[860px]:flex-col max-[860px]:gap-[6px] max-[860px]:p-[6px] max-[640px]:rounded-[10px]',
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <Button
          type="button"
          variant="ghost"
          size="none"
          className={cn(
            'absolute top-[14px] left-4 z-20 flex h-[30px] w-[30px] cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-[#7c8794] transition-transform duration-180 ease-in-out hover:-translate-y-px hover:bg-transparent hover:text-[#7c8794]',
            'after:pointer-events-none after:absolute after:top-1/2 after:left-[calc(100%+12px)] after:-translate-x-[2px] after:-translate-y-1/2 after:rounded-full after:bg-[rgba(243,245,248,0.96)] after:px-6 after:py-[10px] after:text-[17px] after:leading-none after:font-medium after:whitespace-nowrap after:text-[#22252b] after:opacity-0 after:shadow-[0_10px_28px_rgba(15,23,42,0.1)] after:transition-[opacity,transform] after:duration-160 after:ease-in-out after:content-[attr(data-tip)] hover:after:translate-x-0 hover:after:opacity-100',
          )}
          data-tip={isFocusMode ? '退出专注' : '专注'}
          aria-label={isFocusMode ? '退出专注' : '专注'}
          onClick={() => setIsFocusMode((v) => !v)}
        >
          <FocusOrbIcon size={20} interactive />
        </Button>

        {!editor.isCreateMode && editor.isLoading ? (
          <>
            <div className={leftPanelBaseClass}>
              <Skeleton className="mb-8 h-10 w-3/4" />
              <Skeleton className="mb-4 h-5 w-full" />
            </div>
            <div
              className={cn(SIDE_PANEL_SHELL_CLASS, isFocusMode ? 'rounded-none' : 'rounded-[6px]')}
            >
              <div className={cn(SIDE_PANEL_HEADER_BG_CLASS, 'px-5 pt-[22px] pb-4')}>
                <Skeleton className="mb-3 h-6 w-full" />
              </div>
            </div>
          </>
        ) : !editor.knowledge ? (
          <div className={cn(leftPanelBaseClass, 'items-center justify-center')}>
            <p className="text-[15px] text-[#aaa] italic">知识文档不存在</p>
          </div>
        ) : (
          <>
            <div className={cn(leftPanelBaseClass, 'relative p-0')}>
              {editor.activeExternalDocUrl ? (
                <iframe
                  key={iframeKey}
                  src={iframeSrc}
                  title={editor.activeTitle || '知识文档'}
                  className="h-full w-full flex-1 border-0 bg-[#fafafa]"
                  allow="clipboard-read; clipboard-write"
                />
              ) : (
                <div className="flex h-full flex-1 flex-col overflow-y-auto px-9 py-7">
                  {canUpdateKnowledge ? (
                    <div className="mx-auto w-full max-w-[820px] flex-1">
                      <StepsEditor
                        value={editor.activeContent}
                        onChange={editor.setContent}
                        onBlur={editor.blurContent}
                        placeholder="在这里填写知识内容…"
                        editorClassName="text-[18px] leading-[1.75]"
                        minHeight={280}
                      />
                    </div>
                  ) : editor.activeContent ? (
                    <div
                      className={cn(
                        KNOWLEDGE_STEPS_CONTENT_CLASSNAME,
                        'mx-auto w-full max-w-[820px] flex-1 text-[17px] leading-[1.75] text-foreground/90 break-words whitespace-pre-wrap',
                      )}
                      dangerouslySetInnerHTML={{
                        __html: formatStepsDisplayHtml(editor.activeContent),
                      }}
                    />
                  ) : (
                    <div className="flex flex-1 items-center justify-center text-[14px] text-[#9aa0aa]">
                      暂无内容
                    </div>
                  )}
                </div>
              )}

              <div className="absolute top-1/2 right-3 z-[2] flex -translate-y-1/2 flex-col items-end gap-2">
                {canUpdateKnowledge ? (
                  docUrlOpen ? (
                    <div className="flex h-8 w-[332px] items-center gap-2 rounded-full bg-[#eef2f6] pr-1.5 pl-3">
                      <Link2 className="h-3.5 w-3.5 shrink-0 text-[#94a3b8]" strokeWidth={1.75} />
                      <input
                        value={docUrlDraft}
                        onChange={(e) => setDocUrlDraft(e.target.value)}
                        onFocus={(e) => e.currentTarget.select()}
                        onBlur={commitDocUrl}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            commitDocUrl();
                          }
                          if (e.key === 'Escape') {
                            e.preventDefault();
                            setDocUrlOpen(false);
                          }
                        }}
                        placeholder="粘贴在线文档链接…"
                        className="min-w-0 flex-1 border-0 bg-transparent p-0 font-inherit text-[12px] text-[#475569] outline-none placeholder:text-[#94a3b8]"
                        autoFocus
                      />
                      {(isDocUrlDirty || editor.activeExternalDocUrl) && (
                        <div className="flex shrink-0 items-center gap-0.5 border-l border-[#cbd5e1]/70 pl-1.5">
                          {isDocUrlDirty ? (
                            <Tooltip title="保存" side="top">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={commitDocUrl}
                                className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-[#2563eb] transition-colors hover:bg-black/[0.06] hover:text-[#2563eb]"
                                aria-label="保存文档链接"
                              >
                                <Check className="h-3.5 w-3.5" strokeWidth={2} />
                              </Button>
                            </Tooltip>
                          ) : (
                            <Tooltip title="新窗口打开" side="top">
                              <a
                                href={editor.activeExternalDocUrl}
                                target="_blank"
                                rel="noreferrer"
                                onMouseDown={(e) => e.preventDefault()}
                                className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[#64748b] no-underline transition-colors hover:bg-black/[0.06] hover:text-[#1e293b]"
                                aria-label="新窗口打开"
                              >
                                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.8} />
                              </a>
                            </Tooltip>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <Tooltip
                      title={editor.activeExternalDocUrl ? '文档链接' : '关联在线文档'}
                      side="left"
                    >
                      <Button
                        type="button"
                        variant="ghost"
                        size="none"
                        aria-label={editor.activeExternalDocUrl ? '文档链接' : '关联在线文档'}
                        className={IFRAME_MODE_BTN_CLASS}
                        onClick={() => {
                          setDocUrlDraft(editor.activeExternalDocUrl);
                          setDocUrlOpen(true);
                        }}
                      >
                        <Link2 className="h-4 w-4" strokeWidth={1.8} />
                      </Button>
                    </Tooltip>
                  )
                ) : editor.activeExternalDocUrl ? (
                  <Tooltip title="在新窗口打开原文档" side="left">
                    <a
                      href={editor.activeExternalDocUrl}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="在新窗口打开原文档"
                      className={cn(IFRAME_MODE_BTN_CLASS, 'no-underline')}
                    >
                      <ArrowUpRight className="h-4 w-4" strokeWidth={1.8} />
                    </a>
                  </Tooltip>
                ) : null}

                {editor.activeExternalDocUrl && canUpdateKnowledge && (
                  <Tooltip title={iframeEditMode ? '查看模式' : '编辑文档'} side="left">
                    <Button
                      type="button"
                      variant="ghost"
                      size="none"
                      aria-label={iframeEditMode ? '查看模式' : '编辑文档'}
                      className={cn(
                        IFRAME_MODE_BTN_CLASS,
                        iframeEditMode &&
                          'bg-[#e8f0fe] text-[var(--theme-primary,#2563eb)] hover:bg-[#dce8fd]',
                      )}
                      onClick={() => setIframeEditMode((v) => !v)}
                    >
                      {iframeEditMode ? (
                        <Eye className="h-4 w-4" strokeWidth={1.8} />
                      ) : (
                        <PencilLine className="h-4 w-4" strokeWidth={1.8} />
                      )}
                    </Button>
                  </Tooltip>
                )}

                <Tooltip title={sidebarCollapsed ? '展开信息栏' : '收起信息栏'} side="left">
                  <Button
                    type="button"
                    variant="ghost"
                    size="none"
                    aria-label={sidebarCollapsed ? '展开信息栏' : '收起信息栏'}
                    className={IFRAME_MODE_BTN_CLASS}
                    onClick={() => setSidebarCollapsed((v) => !v)}
                  >
                    {sidebarCollapsed ? (
                      <PanelRightOpen className="h-4 w-4" strokeWidth={1.8} />
                    ) : (
                      <PanelRightClose className="h-4 w-4" strokeWidth={1.8} />
                    )}
                  </Button>
                </Tooltip>
              </div>
            </div>

            {!sidebarCollapsed && (
              <KnowledgeDetailSidePanel
                editor={editor}
                spaces={spaces}
                isFocusMode={isFocusMode}
                canUpdateKnowledge={canUpdateKnowledge}
                canDeleteKnowledge={canDeleteKnowledge}
                shouldShowSystemTagsSection={shouldShowSystemTagsSection}
                learningAction={learningAction}
                relatedLinksSectionRef={relatedLinksSectionRef}
                onSelectKnowledge={onSelectKnowledge}
                onDelete={() => {
                  onDelete?.(knowledgeId!);
                  onClose();
                }}
              />
            )}
          </>
        )}
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
