import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { arrayMove } from '@dnd-kit/sortable';
import { Eye, Library, Loader2, Save, Shuffle } from 'lucide-react';
import { toast } from 'sonner';

import { useTags } from '@/api/tags';
import { QuestionDocumentList } from '@/components/questions/question-document-list';
import { QuestionImportDialog } from '@/components/questions/question-import-dialog';
import { QuizOutlinePanel } from '@/components/quizzes/quiz-outline-panel';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FILLED_PLAIN_FIELD_CLASSNAME } from '@/components/ui/interactive-styles';
import { Input } from '@/components/ui/input';
import { EditorPageShell, PageWorkbench } from '@/components/ui/page-shell';
import { ROUTES } from '@/config/routes';
import { useCreateQuiz, useUpdateQuiz } from '@/features/quizzes/api/create-quiz';
import { useQuizDetail } from '@/features/quizzes/api/get-quizzes';
import {
  QuestionPickerModal,
  type QuestionPickerTab,
} from '@/features/quizzes/components/question-picker-modal';
import { QuizPreviewWorkbench } from '@/features/quizzes/components/quiz-preview-workbench';
import type { QuizCreateRequest, QuizDraftState } from '@/features/quizzes/types';
import { apiClient } from '@/lib/api-client';
import { useAuth } from '@/lib/auth';
import { showApiError } from '@/lib/error-handler';
import {
  createBlankEditableQuestion,
  questionToEditableItem,
  type EditableQuestionItem,
} from '@/lib/question-editor';
import { cn } from '@/lib/utils';
import type { QuestionType } from '@/types/common';
import type { Question } from '@/types/question';

import {
  buildQuizEditableItem,
  buildQuizQuestionChanges,
  buildQuizSubmitPayload,
  validateQuizDraft,
} from './quiz-form.helpers';

const TWO_PANEL_QUIZ_WORKBENCH_CLASSNAME =
  'grid h-full min-h-0 min-w-0 items-stretch gap-3 [grid-template-columns:minmax(15rem,17.5rem)_minmax(0,1fr)] 2xl:[grid-template-columns:minmax(17rem,19.5rem)_minmax(0,1fr)]';

export const QuizForm: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { hasCapability } = useAuth();
  const canCreateQuestion = hasCapability('questions.add_question');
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
  const [pickerState, setPickerState] = useState<{ open: boolean; tab: QuestionPickerTab }>({
    open: false,
    tab: 'manual',
  });
  const [successModalOpen, setSuccessModalOpen] = useState(false);
  const [pendingQuizData, setPendingQuizData] = useState<QuizCreateRequest | null>(null);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const initializedRef = useRef(false);

  const { data: quizData } = useQuizDetail(Number(id));
  const { data: spaceTags } = useTags({ tag_type: 'SPACE', enabled: !isPreviewRoute });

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

  const handleAddQuestions = useCallback(
    (questions: Question[]) => {
      const toAdd = questions.filter((q) => !selectedSourceQuestionIds.has(q.id));
      if (toAdd.length === 0) {
        toast.info('所选题目均已在试卷中');
        return;
      }
      const nextItems = toAdd.map((q) => questionToEditableItem(q));
      setItems((prev) => [...prev, ...nextItems]);
      setActiveKey(nextItems[nextItems.length - 1]?.key ?? null);
      toast.success(`已加入 ${nextItems.length} 道题目`);
    },
    [selectedSourceQuestionIds],
  );

  const handleImportedQuestions = useCallback((questions: Question[]) => {
    if (questions.length === 0) return;
    const nextItems = questions.map((question) => questionToEditableItem(question));
    setItems((prev) => [...prev, ...nextItems]);
    setActiveKey(nextItems[nextItems.length - 1]?.key ?? null);
  }, []);

  const handleAddBlank = useCallback((questionType: QuestionType = 'SINGLE_CHOICE') => {
    const blank = createBlankEditableQuestion(questionType);
    setItems((prev) => [...prev, blank]);
    setActiveKey(blank.key);
    setShowAddMenu(false);
  }, []);

  const handleUpdateItem = useCallback((key: string, patch: Partial<EditableQuestionItem>) => {
    setItems((prev) => prev.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  }, []);

  const handleBatchScoreChange = useCallback((questionType: QuestionType, score: string) => {
    setItems((prev) =>
      prev.map((item) => (item.questionType === questionType ? { ...item, score } : item)),
    );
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
        <div className={TWO_PANEL_QUIZ_WORKBENCH_CLASSNAME}>
          <div className="min-h-0 overflow-hidden rounded-xl border border-border bg-background">
            <QuizOutlinePanel
              items={items}
              activeKey={activeKey}
              itemDisplayMode="plain"
              onSelectItem={setActiveKey}
              onReorderItems={handleReorderItems}
              onBatchScoreChange={handleBatchScoreChange}
            />
          </div>

          <div className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-background">
            <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border px-5">
              <div className="min-w-0 flex-1 max-w-[360px]">
                <Input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="输入试卷标题..."
                  className={cn(
                    'h-9 rounded-lg px-3.5 text-[14px] font-semibold placeholder:text-text-muted/50',
                    FILLED_PLAIN_FIELD_CLASSNAME,
                  )}
                />
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPickerState({ open: true, tab: 'manual' })}
                  className="h-9 rounded-lg px-3 text-[12px] font-medium"
                >
                  <Library className="mr-1.5 h-3.5 w-3.5" />
                  从题库选题
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPickerState({ open: true, tab: 'random' })}
                  className="h-9 rounded-lg px-3 text-[12px] font-medium"
                >
                  <Shuffle className="mr-1.5 h-3.5 w-3.5" />
                  按规则抽题
                </Button>
                {canCreateQuestion ? (
                  <QuestionImportDialog
                    triggerLabel="导入题目"
                    triggerVariant="outline"
                    onImported={handleImportedQuestions}
                  />
                ) : null}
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
                  className="h-9 rounded-lg bg-foreground px-3.5 text-[12px] font-semibold text-background hover:bg-foreground/90"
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
        </div>
      </PageWorkbench>

      <QuestionPickerModal
        open={pickerState.open}
        initialTab={pickerState.tab}
        onOpenChange={(open) => setPickerState((prev) => ({ ...prev, open }))}
        spaceTags={spaceTags}
        selectedQuestionIds={selectedSourceQuestionIds}
        onAddQuestions={handleAddQuestions}
      />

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
