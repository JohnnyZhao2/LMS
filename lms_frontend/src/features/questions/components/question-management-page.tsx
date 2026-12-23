import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { useTags } from '@/api/tags';
import { SpaceFilterPills, TagFilterSection } from '@/components/tags/tag-filter-chip';
import { CircleButton } from '@/components/ui/circle-button';
import { PageWorkbench } from '@/components/ui/page-shell';
import { ScrollContainer } from '@/components/ui/scroll-container';
import { DESKTOP_SEARCH_INPUT_CLASSNAME, SearchInput } from '@/components/ui/search-input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { QUESTION_TYPE_FILTER_OPTIONS } from '@/config/questions';
import { useAuth } from '@/lib/auth';
import type { QuestionType } from '@/types/common';

import { QuestionImportDialog } from '@/components/questions/question-import-dialog';
import { QuestionTab } from './question-tab';

export const QuestionManagementPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [filterQuestionType, setFilterQuestionType] = useState<QuestionType | 'all'>('all');
  const [filterSpaceTagId, setFilterSpaceTagId] = useState<number | undefined>(undefined);
  const [filterTagIds, setFilterTagIds] = useState<number[]>([]);
  const [createTrigger, setCreateTrigger] = useState(0);
  const [prevTriggerCreateFromQuery, setPrevTriggerCreateFromQuery] = useState(false);
  const { hasCapability } = useAuth();
  const canCreateQuestion = hasCapability('questions.add_question');
  const triggerCreateFromQuery =
    new URLSearchParams(location.search).get('create') === '1' && canCreateQuestion;

  if (triggerCreateFromQuery !== prevTriggerCreateFromQuery) {
    setPrevTriggerCreateFromQuery(triggerCreateFromQuery);
    if (triggerCreateFromQuery) {
      setCreateTrigger((n) => n + 1);
    }
  }

  useEffect(() => {
    if (!triggerCreateFromQuery) return;
    const nextParams = new URLSearchParams(location.search);
    nextParams.delete('create');
    const nextSearch = nextParams.toString();
    navigate(
      {
        pathname: location.pathname,
        search: nextSearch ? `?${nextSearch}` : '',
        hash: location.hash,
      },
      { replace: true },
    );
  }, [location.hash, location.pathname, location.search, navigate, triggerCreateFromQuery]);
  const { data: spaceTags = [] } = useTags({ tag_type: 'SPACE' });
  const { data: questionTags = [] } = useTags({
    tag_type: 'TAG',
    used_by: 'question',
    space_tag_id: filterSpaceTagId,
    tag_ids: filterTagIds.length > 0 ? filterTagIds : undefined,
    used_only: true,
  });

  return (
    <PageWorkbench>
      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row">
        {/* 左侧固定筛选栏：空间 + 标签（对齐知识中心视觉） */}
        <aside className="flex min-h-0 w-full shrink-0 flex-col overflow-hidden rounded-xl border border-border/70 bg-[#F6F8FC] lg:w-[248px]">
          <ScrollContainer className="min-h-0 flex-1 overflow-y-auto p-4">
            <div className="space-y-5">
              <div>
                <div className="mb-2.5 text-[11.5px] font-semibold text-text-muted">所属空间</div>
                <SpaceFilterPills
                  spaceTags={spaceTags}
                  selectedSpaceId={filterSpaceTagId}
                  onSelect={(spaceId) => {
                    if (filterSpaceTagId === spaceId) return;
                    setFilterSpaceTagId(spaceId);
                    setFilterTagIds([]);
                  }}
                />
              </div>

              <TagFilterSection
                title="标签筛选"
                tags={questionTags}
                selectedTagIds={filterTagIds}
                grouped
                onToggle={(tagId) =>
                  setFilterTagIds((prev) =>
                    prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId],
                  )
                }
                onClear={() => setFilterTagIds([])}
              />
            </div>
          </ScrollContainer>
        </aside>

        {/* 右侧高密度题目流 */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-hidden">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <SegmentedControl
              value={filterQuestionType}
              onChange={(value) => setFilterQuestionType(value as QuestionType | 'all')}
              options={QUESTION_TYPE_FILTER_OPTIONS}
              className="w-full sm:w-auto sm:shrink-0"
            />

            <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
              <SearchInput
                className={DESKTOP_SEARCH_INPUT_CLASSNAME}
                placeholder="搜索题干或标签..."
                value={search}
                onChange={setSearch}
              />
              {canCreateQuestion && <QuestionImportDialog />}
              {canCreateQuestion && (
                <CircleButton
                  onClick={() => setCreateTrigger((n) => n + 1)}
                  label="新建题目"
                  className="shrink-0"
                />
              )}
            </div>
          </div>

          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <QuestionTab
              search={search}
              filterQuestionType={filterQuestionType}
              filterSpaceTagId={filterSpaceTagId}
              filterTagIds={filterTagIds}
              spaceTags={spaceTags}
              createTrigger={createTrigger}
            />
          </div>
        </div>
      </div>
    </PageWorkbench>
  );
};
