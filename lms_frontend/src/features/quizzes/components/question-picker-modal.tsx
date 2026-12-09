import * as React from 'react';
import { Loader2, Search, Shuffle } from 'lucide-react';
import { toast } from 'sonner';

import { useRandomPickAvailable, useRandomPickQuestions } from '@/api/questions/create-question';
import { useQuestions } from '@/api/questions/get-questions';
import { useTags } from '@/api/tags';
import { SpaceFilterPills, TagFilterSection } from '@/components/tags/tag-filter-chip';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { CompactNumberInput } from '@/components/ui/compact-number-input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { ScrollContainer } from '@/components/ui/scroll-container';
import { SegmentedControl } from '@/components/ui/segmented-control';
import {
  QUESTION_TYPE_CONFIG,
  QUESTION_TYPE_FILTER_OPTIONS,
  QUESTION_TYPES,
} from '@/config/questions';
import { showApiError } from '@/lib/error-handler';
import { richTextToPreviewText } from '@/lib/rich-text';
import { cn } from '@/lib/utils';
import type { QuestionType, Tag } from '@/types/common';
import type { Question } from '@/types/question';

export type QuestionPickerTab = 'manual' | 'random';

interface QuestionPickerModalProps {
  open: boolean;
  initialTab: QuestionPickerTab;
  onOpenChange: (open: boolean) => void;
  spaceTags?: Tag[];
  selectedQuestionIds: ReadonlySet<number>;
  onAddQuestions: (questions: Question[]) => void;
}

export const QuestionPickerModal: React.FC<QuestionPickerModalProps> = ({
  open,
  initialTab,
  onOpenChange,
  spaceTags = [],
  selectedQuestionIds,
  onAddQuestions,
}) => {
  const [activeTab, setActiveTab] = React.useState<QuestionPickerTab>(initialTab);
  const [spaceId, setSpaceId] = React.useState<number | undefined>(undefined);
  const [tagIds, setTagIds] = React.useState<number[]>([]);
  const [manualType, setManualType] = React.useState<QuestionType | 'all'>('all');
  const [manualSearch, setManualSearch] = React.useState('');
  const [hideAdded, setHideAdded] = React.useState(true);
  const [manualPage, setManualPage] = React.useState(1);
  const [pickedMap, setPickedMap] = React.useState<Record<number, Question>>({});
  const [randomCounts, setRandomCounts] = React.useState<Record<QuestionType, number>>({
    SINGLE_CHOICE: 5,
    MULTIPLE_CHOICE: 3,
    TRUE_FALSE: 2,
    SHORT_ANSWER: 0,
  });

  const randomPickMutation = useRandomPickQuestions();

  const openResetKey = `${open ? '1' : '0'}:${initialTab}`;
  const [prevOpenResetKey, setPrevOpenResetKey] = React.useState(openResetKey);
  if (openResetKey !== prevOpenResetKey) {
    setPrevOpenResetKey(openResetKey);
    if (open) {
      setActiveTab(initialTab);
      setPickedMap({});
    }
  }

  const excludeIdList = React.useMemo(() => Array.from(selectedQuestionIds), [selectedQuestionIds]);

  const { data: tags = [] } = useTags({
    tag_type: 'TAG',
    used_by: 'question',
    space_tag_id: spaceId,
    used_only: true,
    enabled: open,
  });

  const { data: manualData, isLoading: manualLoading } = useQuestions({
    page: manualPage,
    pageSize: 15,
    search: manualSearch.trim() || undefined,
    spaceTagId: spaceId,
    questionType: manualType === 'all' ? undefined : manualType,
    tagIds: tagIds.length > 0 ? tagIds : undefined,
    excludeIds: hideAdded && excludeIdList.length > 0 ? excludeIdList : undefined,
    enabled: open && activeTab === 'manual',
  });

  const { data: availableRes, isFetching: loadingAvailable } = useRandomPickAvailable({
    spaceTagId: spaceId,
    tagIds,
    excludeIds: excludeIdList,
    enabled: open && activeTab === 'random',
  });

  const availableCounts = React.useMemo(() => availableRes?.available ?? {}, [availableRes]);
  const manualQuestions = manualData?.results ?? [];
  const manualTotal = manualData?.count ?? 0;
  const pickedList = Object.values(pickedMap);

  const toggleManualPick = (q: Question) => {
    if (selectedQuestionIds.has(q.id)) return;
    setPickedMap((prev) => {
      if (prev[q.id]) {
        const next = { ...prev };
        delete next[q.id];
        return next;
      }
      return { ...prev, [q.id]: q };
    });
  };

  const selectAllManualPage = () => {
    const selectable = manualQuestions.filter((q) => !selectedQuestionIds.has(q.id));
    if (selectable.length === 0) return;
    const allPicked = selectable.every((q) => Boolean(pickedMap[q.id]));
    setPickedMap((prev) => {
      const next = { ...prev };
      selectable.forEach((q) => {
        if (allPicked) delete next[q.id];
        else next[q.id] = q;
      });
      return next;
    });
  };

  const effectiveRandomCounts = React.useMemo(() => {
    const res = {} as Record<QuestionType, number>;
    for (const type of QUESTION_TYPES) {
      res[type] = Math.min(Math.max(0, randomCounts[type] ?? 0), availableCounts[type] ?? 0);
    }
    return res;
  }, [availableCounts, randomCounts]);

  const totalRandomAvailable = QUESTION_TYPES.reduce(
    (sum, type) => sum + (availableCounts[type] ?? 0),
    0,
  );
  const totalRandomWant = QUESTION_TYPES.reduce(
    (sum, type) => sum + (effectiveRandomCounts[type] ?? 0),
    0,
  );

  const handleConfirm = async () => {
    if (activeTab === 'manual') {
      if (pickedList.length === 0) return;
      onAddQuestions(pickedList);
      onOpenChange(false);
      return;
    }

    if (totalRandomWant <= 0) {
      toast.warning('请先设置需要抽取的题目数量');
      return;
    }
    try {
      const res = await randomPickMutation.mutateAsync({
        space_tag_id: spaceId ?? null,
        tag_ids: tagIds,
        exclude_ids: excludeIdList,
        counts: effectiveRandomCounts,
      });
      if (!res.questions.length) {
        toast.warning('当前范围内没有可抽取的题目');
        return;
      }
      onAddQuestions(res.questions);
      onOpenChange(false);
    } catch (error) {
      showApiError(error, '随机抽题失败');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[min(720px,86vh)] max-w-[min(980px,calc(100vw-32px))] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="flex-row items-center justify-between gap-3 border-b border-border px-5 py-3.5 pr-12">
          <div className="space-y-0.5">
            <DialogTitle className="text-[16px] font-semibold">从题库添加题目</DialogTitle>
            <DialogDescription className="text-xs">
              支持宽屏多选批量加入，或按空间与标签规则一键随机抽题
            </DialogDescription>
          </div>
          <SegmentedControl
            size="sm"
            value={activeTab}
            onChange={(v) => setActiveTab(v as QuestionPickerTab)}
            options={[
              { value: 'manual', label: '手动挑题' },
              { value: 'random', label: '按规则随机抽题' },
            ]}
          />
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden sm:flex-row">
          {/* 共享左侧范围筛选：空间 + 标签 */}
          <aside className="flex min-h-0 w-full shrink-0 flex-col overflow-hidden border-b border-border bg-[#F6F8FC] sm:w-[232px] sm:border-b-0 sm:border-r">
            <ScrollContainer className="min-h-0 flex-1 overflow-y-auto p-4">
              <div className="space-y-4">
                <div>
                  <div className="mb-2 text-[11.5px] font-semibold text-text-muted">所属空间</div>
                  <SpaceFilterPills
                    spaceTags={spaceTags}
                    selectedSpaceId={spaceId}
                    onSelect={(nextSpaceId) => {
                      setSpaceId(nextSpaceId);
                      setTagIds([]);
                      setManualPage(1);
                    }}
                  />
                </div>

                <TagFilterSection
                  title={activeTab === 'random' ? '包含标签（交集）' : '标签'}
                  tags={tags}
                  selectedTagIds={tagIds}
                  onToggle={(tagId) => {
                    setTagIds((prev) =>
                      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId],
                    );
                    setManualPage(1);
                  }}
                />

                {activeTab === 'manual' && (
                  <div className="border-t border-black/[0.06] pt-3.5">
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-text-muted">
                      <Checkbox
                        checked={hideAdded}
                        onCheckedChange={(checked) => {
                          setHideAdded(Boolean(checked));
                          setManualPage(1);
                        }}
                      />
                      <span>隐藏已加入试卷的题</span>
                    </label>
                  </div>
                )}
              </div>
            </ScrollContainer>
          </aside>

          {activeTab === 'manual' ? (
            <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
              <div className="flex flex-wrap items-center gap-2 border-b border-border/70 px-4 py-3">
                <div className="relative min-w-[180px] flex-1">
                  <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
                  <Input
                    value={manualSearch}
                    onChange={(e) => {
                      setManualSearch(e.target.value);
                      setManualPage(1);
                    }}
                    placeholder="搜索题干或标签..."
                    className="h-8 pl-8 text-xs"
                  />
                </div>
                <SegmentedControl
                  size="sm"
                  value={manualType}
                  onChange={(v) => {
                    setManualType(v as QuestionType | 'all');
                    setManualPage(1);
                  }}
                  options={QUESTION_TYPE_FILTER_OPTIONS}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={selectAllManualPage}
                  className="h-8 px-2.5 text-xs"
                >
                  全选本页
                </Button>
              </div>

              <ScrollContainer className="min-h-0 flex-1 overflow-y-auto p-4">
                {manualLoading ? (
                  <div className="flex items-center justify-center py-16">
                    <Loader2 className="h-5 w-5 animate-spin text-text-muted" />
                  </div>
                ) : manualQuestions.length === 0 ? (
                  <div className="py-16 text-center text-xs text-text-muted">
                    当前筛选条件下没有可选题目
                  </div>
                ) : (
                  <div className="divide-y divide-border/70 overflow-hidden rounded-lg border border-border/80 bg-background">
                    {manualQuestions.map((q) => {
                      const alreadyInQuiz = selectedQuestionIds.has(q.id);
                      const isPicked = Boolean(pickedMap[q.id]);
                      const qTags = q.tags ?? [];
                      return (
                        <div
                          key={q.id}
                          onClick={() => toggleManualPick(q)}
                          className={cn(
                            'grid grid-cols-[18px_44px_minmax(0,1fr)_84px] items-start gap-2.5 px-3.5 py-2.5 transition-colors',
                            alreadyInQuiz
                              ? 'cursor-not-allowed bg-muted/20 opacity-55'
                              : isPicked
                                ? 'cursor-pointer bg-primary/[0.04]'
                                : 'cursor-pointer hover:bg-muted/30',
                          )}
                        >
                          <div className="pt-0.5" onClick={(e) => e.stopPropagation()}>
                            <Checkbox
                              checked={alreadyInQuiz || isPicked}
                              disabled={alreadyInQuiz}
                              onCheckedChange={() => toggleManualPick(q)}
                            />
                          </div>
                          <span className="mt-0.5 inline-flex h-[20px] w-10 items-center justify-center rounded-[4px] bg-muted/70 text-[11.5px] font-medium text-foreground/80">
                            {QUESTION_TYPE_CONFIG[q.question_type].label}
                          </span>
                          <div className="min-w-0">
                            <div className="line-clamp-1 text-[13.5px] font-medium leading-snug text-foreground">
                              {richTextToPreviewText(q.content)}
                            </div>
                            {qTags.length > 0 && (
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11.5px] text-text-muted/75">
                                {qTags.map((t) => (
                                  <span key={t.id}>#{t.name}</span>
                                ))}
                              </div>
                            )}
                          </div>
                          <div className="flex items-center justify-end gap-1.5 pt-0.5 text-[11.5px] text-text-muted">
                            {alreadyInQuiz ? (
                              <span className="font-medium text-emerald-600">已加入</span>
                            ) : q.space_tag ? (
                              <>
                                <span
                                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                                  style={{
                                    backgroundColor: q.space_tag.color || 'var(--theme-primary)',
                                  }}
                                />
                                <span className="truncate">{q.space_tag.name}</span>
                              </>
                            ) : (
                              <span>—</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </ScrollContainer>

              {manualTotal > 15 && (
                <div className="border-t border-border/70 px-4 py-2">
                  <Pagination
                    variant="compact"
                    current={manualPage}
                    total={manualTotal}
                    pageSize={15}
                    onChange={setManualPage}
                    className="justify-center"
                  />
                </div>
              )}
            </div>
          ) : (
            <ScrollContainer className="min-h-0 flex-1 overflow-y-auto bg-background p-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground">设置各题型抽取数量</span>
                  <span className="text-text-muted">
                    当前范围内可用未加入题：{' '}
                    {loadingAvailable ? (
                      <Loader2 className="inline h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <strong className="tabular-nums text-foreground">
                        {totalRandomAvailable}
                      </strong>
                    )}{' '}
                    道
                  </span>
                </div>
                <div className="space-y-3">
                  {QUESTION_TYPES.map((type) => {
                    const avail = availableCounts[type] ?? 0;
                    const value = effectiveRandomCounts[type] ?? 0;
                    return (
                      <div
                        key={type}
                        className="flex items-center justify-between gap-3 rounded-lg border border-border/70 px-3.5 py-2.5"
                      >
                        <div className="flex items-center gap-2.5 text-xs">
                          <span className="inline-flex h-[22px] w-10 items-center justify-center rounded-[4px] bg-muted/70 text-xs font-medium text-foreground/80">
                            {QUESTION_TYPE_CONFIG[type].label}
                          </span>
                          <span className="tabular-nums text-text-muted">可用 {avail} 题</span>
                        </div>
                        <CompactNumberInput
                          mode="integer"
                          value={String(value)}
                          min={0}
                          max={avail}
                          step={1}
                          unit="题"
                          disabled={avail === 0}
                          onChange={(raw) => {
                            const num = Math.max(0, Math.min(avail, Math.round(Number(raw) || 0)));
                            setRandomCounts((prev) => ({ ...prev, [type]: num }));
                          }}
                          inputWidthClassName="w-10"
                          inputClassName="text-xs"
                          className="h-8"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </ScrollContainer>
          )}
        </div>

        <DialogFooter className="items-center justify-between gap-3 border-t border-border bg-muted/20 px-5 py-3 sm:justify-between">
          <span className="text-xs text-text-muted tabular-nums">
            {activeTab === 'manual'
              ? `当前共 ${manualTotal} 道可选，已勾中 ${pickedList.length} 道`
              : `将从 ${totalRandomAvailable} 道可用题中随机抽取 ${totalRandomWant} 道`}
          </span>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              取消
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={
                activeTab === 'manual'
                  ? pickedList.length === 0
                  : totalRandomWant <= 0 || randomPickMutation.isPending
              }
              onClick={() => void handleConfirm()}
              className="gap-1.5"
            >
              {activeTab === 'random' &&
                (randomPickMutation.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Shuffle className="h-3.5 w-3.5" />
                ))}
              {activeTab === 'manual'
                ? `加入所选 (${pickedList.length})`
                : `随机抽取并加入 (${totalRandomWant})`}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
