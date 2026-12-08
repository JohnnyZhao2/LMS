import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { arrayMove } from '@dnd-kit/sortable';
import { Eye, Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { THREE_PANEL_EDITOR_WORKBENCH_CLASSNAME } from '@/components/ui/editor-layout';
import { FILLED_PLAIN_FIELD_CLASSNAME } from '@/components/ui/interactive-styles';
import { Input } from '@/components/ui/input';
import { EditorPageShell, PageWorkbench } from '@/components/ui/page-shell';
import { ROUTES } from '@/config/routes';
import { useTags } from '@/api/tags';
import { useQuestions } from '@/api/questions/get-questions';
import { QuestionBankPanel } from '@/features/quizzes/components/question-bank-panel';
import { QuestionDetailDialog } from '@/components/questions/question-detail-dialog';
import { QuestionDocumentList } from '@/components/questions/question-document-list';
import {
  createBlankEditableQuestion,
  questionToEditableItem,
  type EditableQuestionItem,
} from '@/lib/question-editor';
import { useAuth } from '@/lib/auth';

import { apiClient } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import type { QuestionType } from '@/types/common';
import type { Question } from '@/types/question';
import type { QuizCreateRequest } from '@/features/quizzes/types';
import { showApiError } from '@/lib/error-handler';

import { useCreateQuiz, useUpdateQuiz } from '@/features/quizzes/api/create-quiz';
import { useQuizDetail } from '@/features/quizzes/api/get-quizzes';
import type { QuizDraftState } from '@/features/quizzes/types';

import {
  buildQuizEditableItem,
  buildQuizQuestionChanges,
  buildQuizSubmitPayload,
  validateQuizDraft,
} from './quiz-form.helpers';
import { QuizOutlinePanel } from '@/components/quizzes/quiz-outline-panel';
import { QuizPreviewWorkbench } from '@/features/quizzes/components/quiz-preview-workbench';

const QUESTION_BANK_PAGE_SIZE = 20;

const COLLAPSED_QUESTION_BANK_WORKBENCH_CLASSNAME =
  'grid h-full min-h-0 min-w-0 items-stretch gap-3 [grid-template-columns:minmax(12rem,14rem)_minmax(0,1fr)_2rem] xl:[grid-template-columns:minmax(15rem,16rem)_minmax(0,1fr)_2rem] 2xl:[grid-template-columns:minmax(18rem,18.5rem)_minmax(0,1fr)_2rem]';

export const QuizForm: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { hasCapability } = useAuth();
  const isEdit = !!id;
  const isPreviewRoute = location.pathname.endsWith('/preview');
  const routeState = location.state as { quizDraft?: QuizDraftState } | null;
  const quizDraft =
    routeState?.quizDraft && (!id || routeState.quizDraft.quizId === Number(id))
      ? routeState.quizDraft
      : undefined;

  const [title, setTitle] = useState('');
  const [items, setItems] = useState<EditableQuestionItem[]>([]);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [resourceSearch, setResourceSearch] = useState('');
  const [filterSpaceTagId, setFilterSpaceTagId] = useState<string>('all');
  const [filterQuestionType, setFilterQuestionType] = useState<string>('all');
  const [questionBankPage, setQuestionBankPage] = useState(1);
  const [previewQuestion, setPreviewQuestion] = useState<Question | null>(null);
  const [successModalOpen, setSuccessModalOpen] = useState(false);
  const [pendingQuizData, setPendingQuizData] = useState<QuizCreateRequest | null>(null);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [questionBankCollapsed, setQuestionBankCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1500 : false,
  );
  const initializedRef = useRef(false);

  const appendItemPreservingFocus = useCallback((item: EditableQuestionItem) => {
    setItems((prev) => [...prev, item]);
    setActiveKey(item.key);
  }, []);

  const { data: quizData } = useQuizDetail(Number(id));
  const { data: spaceTags } = useTags({ tag_type: 'SPACE', enabled: !isPreviewRoute });
  const { data: questionsData, isLoading: questionsLoading } = useQuestions({
    page: questionBankPage,
    pageSize: QUESTION_BANK_PAGE_SIZE,
    search: resourceSearch || undefined,
    spaceTagId: filterSpaceTagId === 'all' ? undefined : Number(filterSpaceTagId),
    questionType: filterQuestionType === 'all' ? undefined : (filterQuestionType as QuestionType),
    enabled: !isPreviewRoute,
  });

  const createQuiz = useCreateQuiz();
  const updateQuiz = useUpdateQuiz();
  const isSubmitting = createQuiz.isPending || updateQuiz.isPending;

  useEffect(() => {
    if (initializedRef.current) return undefined;

    let cancelled = false;

    const bootstrap = async () => {
      if (quizDraft) {
        setTitle(quizDraft.title);
        setItems(quizDraft.items);
        setActiveKey(quizDraft.items[0]?.key ?? null);
        initializedRef.current = true;
        return;
      }

      if (isEdit) {
        if (!quizData) return;

        const sorted = [...(quizData.questions ?? [])].sort((a, b) => a.order - b.order);
        const loadedItems = sorted.map(buildQuizEditableItem);

        if (cancelled) return;

        setTitle(quizData.title);
        setItems(loadedItems);
        setActiveKey(loadedItems[0]?.key ?? null);
        initializedRef.current = true;
        return;
      }

      const qidParam = searchParams.get('question_ids');
      let loadedItems: EditableQuestionItem[] = [];
      if (qidParam) {
        const questionIds = qidParam.split(',').map(Number).filter(Boolean);
        loadedItems = await Promise.all(
          questionIds.map(async (questionId) => {
            const question = await apiClient.get<Question>(`/questions/${questionId}/`);
            return questionToEditableItem(question);
          }),
        );
        if (cancelled) return;
      }

      setTitle('');
      setItems(loadedItems);
      setActiveKey(loadedItems[0]?.key ?? null);
      initializedRef.current = true;
    };

    void bootstrap();

    return () => {
      cancelled = true;
    };
  }, [isEdit, quizData, quizDraft, searchParams]);

  const selectedSourceQuestionIds = useMemo(
    () =>
      new Set(
        items
          .map((item) => item.sourceQuestionId ?? item.questionId)
          .filter((value): value is number => Boolean(value)),
      ),
    [items],
  );

  const workbenchClassName = questionBankCollapsed
    ? COLLAPSED_QUESTION_BANK_WORKBENCH_CLASSNAME
    : THREE_PANEL_EDITOR_WORKBENCH_CLASSNAME;

  const handleAddQuestion = useCallback(
    async (question: Question) => {
      if (selectedSourceQuestionIds.has(question.id)) {
        toast.warning('该题目已在试卷中');
        return;
      }

      try {
        const full = await apiClient.get<Question>(`/questions/${question.id}/`);
        appendItemPreservingFocus(questionToEditableItem(full));
        toast.success('已添加到试卷');
      } catch (error) {
        showApiError(error);
      }
    },
    [appendItemPreservingFocus, selectedSourceQuestionIds],
  );

  const handleAddBlank = useCallback(
    (questionType: QuestionType = 'SINGLE_CHOICE') => {
      appendItemPreservingFocus(
        createBlankEditableQuestion(
          questionType,
          filterSpaceTagId !== 'all' ? Number(filterSpaceTagId) : null,
        ),
      );
    },
    [appendItemPreservingFocus, filterSpaceTagId],
  );

  const handleUpdateItem = useCallback((key: string, patch: Partial<EditableQuestionItem>) => {
    setItems((prev) => prev.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  }, []);

  const handleRemoveItem = useCallback((key: string) => {
    setItems((prev) => prev.filter((item) => item.key !== key));
    setActiveKey((current) => (current === key ? null : current));
  }, []);

  const handleReorderItems = useCallback((fromKey: string, toKey: string) => {
    setItems((prev) => {
      const oldIndex = prev.findIndex((item) => item.key === fromKey);
      const newIndex = prev.findIndex((item) => item.key === toKey);
      if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) return prev;
      return arrayMove(prev, oldIndex, newIndex);
    });
  }, []);

  const handlePreviewQuestion = useCallback(async (question: Question) => {
    try {
      const full = await apiClient.get<Question>(`/questions/${question.id}/`);
      setPreviewQuestion(full);
    } catch (error) {
      showApiError(error);
    }
  }, []);

  const saveQuiz = async (data: QuizCreateRequest) => {
    try {
      if (isEdit) {
        await updateQuiz.mutateAsync({ id: Number(id), data });
        toast.success('试卷更新成功');
        navigate(ROUTES.QUIZZES);
      } else {
        await createQuiz.mutateAsync(data);
        setSuccessModalOpen(true);
      }
      setPendingQuizData(null);
    } catch (error) {
      showApiError(error);
    }
  };

  const handleSubmitQuiz = () => {
    const validationMessage = validateQuizDraft({
      title,
      items,
    });
    if (validationMessage) {
      if (validationMessage === '请添加题目') {
        return toast.warning(validationMessage);
      }
      return toast.error(validationMessage);
    }

    const data: QuizCreateRequest = buildQuizSubmitPayload({
      title,
      items,
    });

    if (items.some((item) => Object.keys(buildQuizQuestionChanges(item)).length > 0)) {
      setPendingQuizData(data);
      return;
    }
    void saveQuiz(data);
  };

  if (isPreviewRoute && isEdit) {
    return (
      <EditorPageShell>
        <PageWorkbench className="min-w-0">
          <QuizPreviewWorkbench
            quizId={Number(id)}
            quizDraft={quizDraft}
            onEdit={
              hasCapability('quizzes.change_quiz')
                ? (targetQuizId) =>
                    navigate(`${ROUTES.QUIZZES}/${targetQuizId}/edit`, {
                      state: quizDraft ? { quizDraft } : undefined,
                    })
                : undefined
            }
            className="min-h-0 flex-1"
          />
        </PageWorkbench>
      </EditorPageShell>
    );
  }

  return (
    <EditorPageShell>
      <PageWorkbench className="min-w-0">
        <div className={workbenchClassName}>
          <div className="min-h-0 overflow-hidden rounded-xl border border-border bg-background">
            <QuizOutlinePanel
              items={items}
              activeKey={activeKey}
              itemDisplayMode="plain"
              onSelectItem={setActiveKey}
              onReorderItems={handleReorderItems}
            />
          </div>

          <div className="min-h-0 flex flex-col overflow-hidden rounded-xl border border-border bg-background">
            <div className="relative flex h-12 shrink-0 items-center justify-end border-b border-border px-5">
              <div className="absolute left-1/2 top-1/2 w-[clamp(13rem,44%,22rem)] -translate-x-1/2 -translate-y-1/2">
                <Input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="输入试卷标题..."
                  className={cn(
                    'h-10 rounded-lg px-5 text-center text-[14px] font-semibold placeholder:text-text-muted/50',
                    FILLED_PLAIN_FIELD_CLASSNAME,
                  )}
                />
              </div>

              <div className="relative z-10 flex shrink-0 items-center gap-2">
                {isEdit ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      navigate(`${ROUTES.QUIZZES}/${id}/preview`, {
                        state: {
                          quizDraft: {
                            quizId: Number(id),
                            title,
                            items,
                          },
                        },
                      })
                    }
                    className="h-9 rounded-lg px-3 text-[12px] font-semibold"
                  >
                    <Eye className="mr-1.5 h-4 w-4" />
                    预览
                  </Button>
                ) : null}
                <Button
                  onClick={handleSubmitQuiz}
                  disabled={isSubmitting}
                  className="h-9 rounded-lg bg-foreground px-3 text-[12px] font-semibold text-background hover:bg-foreground/90"
                >
                  {isSubmitting ? (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-1.5 h-4 w-4" />
                  )}
                  保存
                </Button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-hidden bg-background">
              <QuestionDocumentList
                items={items}
                activeKey={activeKey}
                spaceTags={spaceTags}
                showScore
                lockQuestionType={false}
                onChangeItem={handleUpdateItem}
                onDeleteItem={handleRemoveItem}
                onSelectItem={setActiveKey}
                addMenuOpen={showAddMenu}
                onAddMenuOpenChange={setShowAddMenu}
                onAddQuestion={handleAddBlank}
              />
            </div>
          </div>

          <div
            className={cn(
              'min-h-0 overflow-hidden rounded-xl border border-border bg-background',
              questionBankCollapsed &&
                'min-h-fit self-start justify-self-end overflow-visible rounded-none border-0 bg-transparent',
            )}
          >
            <QuestionBankPanel
              collapsed={questionBankCollapsed}
              onToggleCollapse={() => setQuestionBankCollapsed((prev) => !prev)}
              resourceSearch={resourceSearch}
              onResourceSearchChange={(value) => {
                setResourceSearch(value);
                setQuestionBankPage(1);
              }}
              filterSpaceTagId={filterSpaceTagId}
              onFilterSpaceTagIdChange={(value) => {
                setFilterSpaceTagId(value);
                setQuestionBankPage(1);
              }}
              filterQuestionType={filterQuestionType}
              onFilterQuestionTypeChange={(value) => {
                setFilterQuestionType(value);
                setQuestionBankPage(1);
              }}
              spaceTags={spaceTags}
              questionsData={questionsData}
              selectedQuestionIds={selectedSourceQuestionIds}
              questionsLoading={questionsLoading}
              page={questionBankPage}
              pageSize={QUESTION_BANK_PAGE_SIZE}
              onPageChange={setQuestionBankPage}
              onPreview={handlePreviewQuestion}
              onAddQuestion={handleAddQuestion}
            />
          </div>
        </div>
      </PageWorkbench>

      <Dialog
        open={successModalOpen}
        onOpenChange={(open) => {
          if (!open) navigate(ROUTES.QUIZZES);
        }}
      >
        <DialogContent className="max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-bold">
              <div className="h-2 w-2 animate-pulse rounded-full bg-secondary-500"></div>
              试卷创建成功
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-6">
            <p className="text-sm leading-relaxed text-text-muted">
              恭喜！试卷 <span className="font-bold text-foreground">「{title}」</span>{' '}
              已成功保存至系统库。
            </p>
            <Button variant="outline" onClick={() => navigate(ROUTES.QUIZZES)}>
              返回列表
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <QuestionDetailDialog
        question={previewQuestion}
        open={!!previewQuestion}
        onOpenChange={(open) => {
          if (!open) {
            setPreviewQuestion(null);
          }
        }}
        onEdit={(question) => {
          setPreviewQuestion(null);
          navigate(`/questions/${question.id}/edit`);
        }}
        onDelete={() => {
          setPreviewQuestion(null);
          toast.info('请在题库管理页删除题目');
        }}
      />
      <ConfirmDialog
        open={pendingQuizData !== null}
        onOpenChange={(open) => {
          if (!open) setPendingQuizData(null);
        }}
        title="更新题库题目？"
        description="修改将同步到所有引用这些题目的当前试卷；已创建任务和历史答卷不会变化。"
        confirmText="确认更新并保存"
        onConfirm={() => {
          if (pendingQuizData) return saveQuiz(pendingQuizData);
        }}
        isConfirming={isSubmitting}
      />
    </EditorPageShell>
  );
};
