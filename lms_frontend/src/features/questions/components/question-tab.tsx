import React from 'react';
import { ArrowRight, Circle, Hash, Pencil, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import {
  useBulkDeleteQuestions,
  useBulkUpdateQuestions,
  useCreateQuestion,
  useDeleteQuestion,
  useUpdateQuestion,
} from '@/api/questions/create-question';
import { useQuestions } from '@/api/questions/get-questions';
import { SelectionIndicator } from '@/components/common/selection-indicator';
import { QuestionDocumentResponsePanel } from '@/components/questions/question-document-answer-panels';
import { QuestionEditCard } from '@/components/questions/question-edit-card';
import { TagInput } from '@/components/tags/tag-input';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollContainer } from '@/components/ui/scroll-container';
import { Spinner } from '@/components/ui/spinner';
import { getQuestionTypeLabel, QUESTION_TYPE_CONFIG } from '@/config/questions';
import { useScopedPagination } from '@/hooks/use-scoped-pagination';
import { useAuth } from '@/lib/auth';
import { showApiError } from '@/lib/error-handler';
import {
  buildQuestionCreatePayload,
  buildQuestionPatchPayload,
  createBlankEditableQuestion,
  hasQuestionAnswer,
  questionToEditableItem,
  type EditableQuestionItem,
} from '@/lib/question-editor';
import { richTextToPreviewText } from '@/lib/rich-text';
import { cn } from '@/lib/utils';
import type { QuestionType, Tag } from '@/types/common';
import type { Question } from '@/types/question';

interface QuestionTabProps {
  search?: string;
  filterQuestionType?: QuestionType | 'all';
  filterSpaceTagId?: number;
  filterTagIds?: number[];
  spaceTags?: Tag[];
  createTrigger?: number;
}

export const QuestionTab: React.FC<QuestionTabProps> = ({
  search = '',
  filterQuestionType = 'all',
  filterSpaceTagId,
  filterTagIds = [],
  spaceTags = [],
  createTrigger = 0,
}) => {
  const [deleteTarget, setDeleteTarget] = React.useState<
    { type: 'single'; id: number } | { type: 'bulk' } | null
  >(null);
  const [selectedMap, setSelectedMap] = React.useState<Record<number, QuestionType>>({});
  const [spacePopoverOpen, setSpacePopoverOpen] = React.useState(false);
  const [tagPopoverOpen, setTagPopoverOpen] = React.useState(false);

  // 原地新建 / 原地编辑状态
  const [inlineDraft, setInlineDraft] = React.useState<EditableQuestionItem | null>(null);
  const [prevCreateTrigger, setPrevCreateTrigger] = React.useState(createTrigger);
  if (createTrigger !== prevCreateTrigger) {
    setPrevCreateTrigger(createTrigger);
    if (createTrigger > 0) {
      setInlineDraft(
        createBlankEditableQuestion(
          filterQuestionType === 'all' ? 'SINGLE_CHOICE' : filterQuestionType,
          filterSpaceTagId ?? null,
        ),
      );
    }
  }

  const navigate = useNavigate();
  const { hasCapability } = useAuth();
  const canEditQuestion = hasCapability('questions.change_question');
  const canDeleteQuestion = hasCapability('questions.delete_question');
  const canCreateQuiz = hasCapability('quizzes.add_quiz');

  const currentScopeKey = `${search}|${filterQuestionType}|${filterSpaceTagId ?? 'all'}|${filterTagIds.join(',')}`;
  const { page, pageSize, onPageChange, onPageSizeChange } = useScopedPagination({
    scopeKey: currentScopeKey,
    initialPageSize: 20,
  });

  const { data, isLoading } = useQuestions({
    page,
    pageSize,
    search: search || undefined,
    questionType: filterQuestionType === 'all' ? undefined : filterQuestionType,
    spaceTagId: filterSpaceTagId,
    tagIds: filterTagIds.length > 0 ? filterTagIds : undefined,
  });

  const createQuestion = useCreateQuestion();
  const updateQuestion = useUpdateQuestion();
  const deleteQuestion = useDeleteQuestion();
  const bulkUpdateQuestions = useBulkUpdateQuestions();
  const bulkDeleteQuestions = useBulkDeleteQuestions();

  const questions = React.useMemo(() => data?.results ?? [], [data?.results]);
  const totalCount = data?.count ?? 0;

  const selectedIds = React.useMemo(() => Object.keys(selectedMap).map(Number), [selectedMap]);
  const canBulkOperate = canEditQuestion || canDeleteQuestion || canCreateQuiz;
  const selectionActive = canBulkOperate && selectedIds.length > 0;
  const allCurrentPageSelected =
    questions.length > 0 && questions.every((q) => Boolean(selectedMap[q.id]));

  React.useEffect(() => {
    if (!selectionActive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setSelectedMap({});
      setSpacePopoverOpen(false);
      setTagPopoverOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectionActive]);

  const selectedTypeBreakdown = React.useMemo(() => {
    const counts: Partial<Record<QuestionType, number>> = {};
    for (const qType of Object.values(selectedMap)) {
      counts[qType] = (counts[qType] ?? 0) + 1;
    }
    return (Object.entries(counts) as Array<[QuestionType, number]>)
      .map(([type, count]) => `${getQuestionTypeLabel(type)} ${count}`)
      .join(' · ');
  }, [selectedMap]);

  const toggleSelect = (question: Question) => {
    setSelectedMap((prev) => {
      if (prev[question.id]) {
        const next = { ...prev };
        delete next[question.id];
        return next;
      }
      return { ...prev, [question.id]: question.question_type };
    });
  };

  const toggleSelectCurrentPage = () => {
    setSelectedMap((prev) => {
      const next = { ...prev };
      questions.forEach((q) => {
        if (allCurrentPageSelected) delete next[q.id];
        else next[q.id] = q.question_type;
      });
      return next;
    });
  };

  const handleSaveInlineDraft = async () => {
    if (!inlineDraft) return;
    if (!inlineDraft.content.trim()) return toast.error('请输入题干内容');
    if (!hasQuestionAnswer(inlineDraft.answer)) return toast.error('请设置正确答案');

    try {
      if (!inlineDraft.questionId) {
        await createQuestion.mutateAsync(buildQuestionCreatePayload(inlineDraft));
        toast.success('题目创建成功');
        setInlineDraft(null);
        return;
      }

      const patch = buildQuestionPatchPayload(
        inlineDraft.original ?? {},
        buildQuestionCreatePayload(inlineDraft),
      );
      if (Object.keys(patch).length > 0) {
        await updateQuestion.mutateAsync({ id: inlineDraft.questionId, data: patch });
        toast.success('题目已更新');
      }
      setInlineDraft(null);
    } catch (error) {
      showApiError(error);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === 'single') {
      try {
        await deleteQuestion.mutateAsync(deleteTarget.id);
        setSelectedMap((prev) => {
          if (!prev[deleteTarget.id]) return prev;
          const next = { ...prev };
          delete next[deleteTarget.id];
          return next;
        });
        if (inlineDraft?.questionId === deleteTarget.id) setInlineDraft(null);
        toast.success('题目已删除');
        setDeleteTarget(null);
      } catch (error) {
        showApiError(error);
      }
      return;
    }

    if (selectedIds.length === 0 || bulkDeleteQuestions.isPending) return;
    try {
      const res = await bulkDeleteQuestions.mutateAsync({ ids: selectedIds });
      if (res.skipped.length > 0) {
        toast.warning(`已删除 ${res.deleted} 道题，${res.skipped.length} 道已被试卷引用无法删除`);
      } else {
        toast.success(`已删除 ${res.deleted} 道题目`);
      }
      setDeleteTarget(null);
      setSelectedMap({});
    } catch (error) {
      showApiError(error, '批量删除失败');
    }
  };

  const handleBulkSpaceAssign = async (spaceId: number | null) => {
    if (selectedIds.length === 0 || bulkUpdateQuestions.isPending) return;
    try {
      const res = await bulkUpdateQuestions.mutateAsync({
        ids: selectedIds,
        update_space: true,
        space_tag_id: spaceId,
      });
      toast.success(`已更新 ${res.updated} 道题目的空间`);
      setSpacePopoverOpen(false);
      setSelectedMap({});
    } catch (error) {
      showApiError(error, '批量修改空间失败');
    }
  };

  const handleBulkAddTag = async (tag: { id: number; name: string }) => {
    if (selectedIds.length === 0 || bulkUpdateQuestions.isPending) return;
    try {
      const res = await bulkUpdateQuestions.mutateAsync({
        ids: selectedIds,
        add_tag_ids: [tag.id],
      });
      toast.success(`已为 ${res.updated} 道题目添加标签「${tag.name}」`);
      setTagPopoverOpen(false);
      setSelectedMap({});
    } catch (error) {
      showApiError(error, '批量添加标签失败');
    }
  };

  const isInlineSaving = createQuestion.isPending || updateQuestion.isPending;

  const renderEditCard = (draft: EditableQuestionItem, key?: number) => (
    <QuestionEditCard
      key={key}
      item={draft}
      className="border-foreground/20 shadow-[0_6px_20px_rgba(15,23,42,0.07)]"
      spaceTags={spaceTags}
      showScore={false}
      onChange={(patch) => setInlineDraft((prev) => (prev ? { ...prev, ...patch } : prev))}
      onSave={() => void handleSaveInlineDraft()}
      onCancel={() => setInlineDraft(null)}
      isSaving={isInlineSaving}
    />
  );

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
      <ScrollContainer className="min-h-0 flex-1 overflow-y-auto pr-1">
        <div className={cn('p-1', selectedIds.length > 0 ? 'pb-20' : 'pb-2')}>
          {inlineDraft && !inlineDraft.questionId && (
            <div className="mb-3">{renderEditCard(inlineDraft)}</div>
          )}

          {isLoading ? (
            <div className="flex items-center justify-center py-20">
              <Spinner />
            </div>
          ) : questions.length === 0 ? (
            <EmptyState
              title="暂无符合条件的题目"
              description="可调整左侧筛选，或点击右上角新建与导入"
            />
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-end gap-3 px-0.5 text-xs text-text-muted">
                {canBulkOperate && (
                  <span className="hidden text-text-muted/60 xl:inline">Shift + 点击多选</span>
                )}
                <span className="tabular-nums">共 {totalCount} 题</span>
              </div>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                {questions.map((question) => {
                  if (inlineDraft?.questionId === question.id && inlineDraft) {
                    return renderEditCard(inlineDraft, question.id);
                  }

                  const isSelected = Boolean(selectedMap[question.id]);
                  const plainExplanation = richTextToPreviewText(question.explanation || '');

                  return (
                    <div
                      key={question.id}
                      onMouseDown={(e) => {
                        if (canBulkOperate && (e.shiftKey || selectionActive)) e.preventDefault();
                      }}
                      onClick={(e) => {
                        if (canBulkOperate && (e.shiftKey || selectionActive)) {
                          e.preventDefault();
                          toggleSelect(question);
                        }
                      }}
                      onDoubleClick={() => {
                        if (!selectionActive && canEditQuestion) {
                          setInlineDraft(questionToEditableItem(question));
                        }
                      }}
                      className={cn(
                        'group flex flex-col gap-3.5 rounded-xl border bg-card p-5 transition-colors',
                        isSelected
                          ? 'border-primary bg-card'
                          : 'border-border/80 hover:border-foreground/20',
                        selectionActive && 'cursor-pointer',
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
                          <span className="inline-flex items-center rounded-[4px] bg-muted/70 px-1.5 py-0.5 text-[11.5px] font-medium text-foreground/80">
                            {QUESTION_TYPE_CONFIG[question.question_type].label}
                          </span>
                          {question.space_tag && (
                            <span className="inline-flex min-w-0 items-center gap-1.5 text-xs text-text-muted">
                              <span
                                className="h-1.5 w-1.5 shrink-0 rounded-full"
                                style={{
                                  backgroundColor:
                                    question.space_tag.color || 'var(--theme-primary)',
                                }}
                              />
                              <span className="truncate">{question.space_tag.name}</span>
                            </span>
                          )}
                          {(question.tags ?? []).map((tag) => (
                            <span key={tag.id} className="text-xs text-text-muted/75">
                              #{tag.name}
                            </span>
                          ))}
                          {question.usage_count > 0 && (
                            <span className="text-xs tabular-nums text-text-muted/70">
                              引用 {question.usage_count}
                            </span>
                          )}
                        </div>

                        {!selectionActive && (canEditQuestion || canDeleteQuestion) && (
                          <div
                            className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {canEditQuestion && (
                              <button
                                type="button"
                                aria-label="编辑题目"
                                title="编辑"
                                onClick={() => setInlineDraft(questionToEditableItem(question))}
                                className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-text-muted/65 transition-colors hover:bg-muted/70 hover:text-foreground"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canDeleteQuestion && (
                              <button
                                type="button"
                                aria-label="删除题目"
                                title="删除"
                                onClick={() => setDeleteTarget({ type: 'single', id: question.id })}
                                className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-text-muted/65 transition-colors hover:bg-destructive/10 hover:text-destructive"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="text-[15px] font-medium leading-[1.6] text-foreground">
                        {richTextToPreviewText(question.content)}
                      </div>

                      <QuestionDocumentResponsePanel
                        compact
                        questionType={question.question_type}
                        options={question.options ?? []}
                        answer={question.answer ?? ''}
                      />

                      {plainExplanation && (
                        <div className="mt-auto line-clamp-1 pt-0.5 text-[12.5px] leading-relaxed text-text-muted/70">
                          解析：{plainExplanation}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </ScrollContainer>

      {totalCount > 0 && (
        <div className="mt-2 border-t border-border/60 pt-2.5">
          <Pagination
            current={page}
            total={totalCount}
            pageSize={pageSize}
            defaultPageSize={20}
            showSizeChanger
            showTotal={(total) => `共 ${total} 条记录`}
            onChange={(nextPage) => onPageChange(nextPage - 1)}
            onShowSizeChange={(_nextPage, nextSize) => onPageSizeChange(nextSize)}
          />
        </div>
      )}

      {selectedIds.length > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-30 flex justify-center px-4">
          <div className="pointer-events-auto flex w-full max-w-[760px] flex-wrap items-center justify-between gap-3 rounded-xl border border-border/80 bg-white px-4 py-2.5 shadow-[0_12px_36px_rgba(15,23,42,0.14)]">
            <div className="flex flex-wrap items-center gap-2.5 text-[13px]">
              <span className="font-semibold text-foreground">
                已选 <span className="tabular-nums text-primary">{selectedIds.length}</span> 题
              </span>
              <button
                type="button"
                onClick={toggleSelectCurrentPage}
                className="cursor-pointer text-xs font-medium text-text-muted transition-colors hover:text-primary"
              >
                {allCurrentPageSelected ? '取消全选' : '全选本页'}
              </button>
              {selectedTypeBreakdown && (
                <span className="text-xs text-text-muted">{selectedTypeBreakdown}</span>
              )}
              <button
                type="button"
                onClick={() => setSelectedMap({})}
                className="cursor-pointer text-xs text-text-muted underline-offset-2 hover:text-foreground hover:underline"
              >
                取消
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canEditQuestion && (
                <>
                  <Popover open={spacePopoverOpen} onOpenChange={setSpacePopoverOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={bulkUpdateQuestions.isPending}
                        className="h-8 gap-1.5 text-xs"
                      >
                        <Circle className="h-3.5 w-3.5" />
                        改空间
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent side="top" align="end" className="w-48 p-1.5">
                      {[
                        {
                          id: null as number | null,
                          name: '未设置空间',
                          color: '#ccc',
                          muted: true,
                        },
                        ...spaceTags.map((s) => ({
                          id: s.id,
                          name: s.name,
                          color: s.color || 'var(--theme-primary)',
                          muted: false,
                        })),
                      ].map((space) => (
                        <button
                          key={space.id ?? 'none'}
                          type="button"
                          onClick={() => void handleBulkSpaceAssign(space.id)}
                          className={cn(
                            'flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs hover:bg-muted',
                            space.muted ? 'text-text-muted' : 'text-foreground',
                          )}
                        >
                          <SelectionIndicator color={space.color} selected={false} size={12} />
                          <span className="truncate">{space.name}</span>
                        </button>
                      ))}
                    </PopoverContent>
                  </Popover>

                  <Popover open={tagPopoverOpen} onOpenChange={setTagPopoverOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={bulkUpdateQuestions.isPending}
                        className="h-8 gap-1.5 text-xs"
                      >
                        <Hash className="h-3.5 w-3.5" />
                        加标签
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent side="top" align="end" className="w-[320px] p-3.5">
                      <TagInput
                        selectedTags={[]}
                        onAdd={(tag) => void handleBulkAddTag(tag)}
                        onRemove={() => undefined}
                        hideChips
                      />
                    </PopoverContent>
                  </Popover>
                </>
              )}

              {canDeleteQuestion && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setDeleteTarget({ type: 'bulk' })}
                  className="h-8 gap-1.5 text-xs text-destructive hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  删除
                </Button>
              )}

              {canCreateQuiz && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => navigate(`/quizzes/create?question_ids=${selectedIds.join(',')}`)}
                  className="h-8 gap-1 px-3.5 text-xs font-semibold"
                >
                  <span>去组卷</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={
          deleteTarget?.type === 'bulk'
            ? `批量删除选中的 ${selectedIds.length} 道题目？`
            : '彻底删除此题目？'
        }
        description={
          deleteTarget?.type === 'bulk'
            ? '已被试卷引用的题目会自动跳过并保留，其余未引用题目将被永久删除。'
            : '此操作将永久删除该题目记录。若该题已被试卷引用，系统会阻止删除。'
        }
        icon={<Trash2 className="h-10 w-10" />}
        iconBgColor="bg-destructive-100"
        iconColor="text-destructive"
        confirmText="确认删除"
        cancelText="取消"
        confirmVariant="destructive"
        onConfirm={handleConfirmDelete}
        isConfirming={
          deleteTarget?.type === 'bulk' ? bulkDeleteQuestions.isPending : deleteQuestion.isPending
        }
      />
    </div>
  );
};
