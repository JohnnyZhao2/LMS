import * as React from 'react';
import { FileCheck, Layers, X } from 'lucide-react';

import { EntityBadge } from '@/components/common/icon-box';
import { Button } from '@/components/ui/button';
import { ListTag } from '@/components/ui/list-tag';
import { Pagination } from '@/components/ui/pagination';
import { ScrollContainer } from '@/components/ui/scroll-container';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { QUIET_OUTLINE_FIELD_CLASSNAME } from '@/components/ui/interactive-styles';
import { SearchInput } from '@/components/ui/search-input';
import { ENTITY_VISUALS, type EntityVisualKey } from '@/config/entity-visuals';
import { cn } from '@/lib/utils';

import type { ResourceFilterType, ResourceItem, SelectedResource } from './task-form.types';

interface TaskResourceLibraryPanelProps {
  resourceTypeFilter: ResourceFilterType;
  onResourceTypeFilterChange: (value: ResourceFilterType) => void;
  availableResources: ResourceItem[];
  selectedResources: SelectedResource[];
  isLoading: boolean;
  resourceSearch: string;
  onResourceSearchChange: (value: string) => void;
  onResourceAdd: (resource: ResourceItem, quizType?: 'PRACTICE' | 'EXAM') => void;
  onResourceRemove: (uid: string) => void;
  onQuizTypeToggle?: (uid: string, nextQuizType: 'PRACTICE' | 'EXAM') => void;
  onResourcesClear?: () => void;
  onDone?: () => void;
  totalResourceCount: number;
  pageSize: number;
  safeCurrentPage: number;
  showPagination: boolean;
  onPageChange: (page: number) => void;
}

const FILTER_OPTIONS: Array<{ label: string; value: ResourceFilterType }> = [
  { label: '全部', value: 'ALL' },
  { label: '学习资料', value: 'DOCUMENT' },
  { label: '试卷', value: 'QUIZ' },
];

const EMPTY_COPY: Record<ResourceFilterType, string> = {
  ALL: '暂无匹配资源',
  DOCUMENT: '暂无匹配文档',
  QUIZ: '暂无匹配试卷',
};

interface ResourceOptionRowProps {
  resource: ResourceItem;
  selected?: boolean;
  onClick?: () => void;
  ariaLabel?: string;
  meta?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

function getResourceEntity(resource: ResourceItem): EntityVisualKey {
  if (resource.resourceType === 'DOCUMENT') return 'knowledge';
  return resource.quizType === 'EXAM'
    ? 'exam'
    : resource.quizType === 'PRACTICE'
      ? 'practice'
      : 'quiz';
}

function renderDocumentTag(resource: ResourceItem) {
  if (
    resource.resourceType !== 'DOCUMENT' ||
    !resource.category ||
    resource.category === '未分类'
  ) {
    return null;
  }
  return (
    <ListTag size="xs" tone="neutral" className="shrink-0 rounded-md px-1.5">
      {resource.category}
    </ListTag>
  );
}

const QUIZ_MODE_OPTIONS = [
  { type: 'PRACTICE', label: '测验', entity: 'practice' },
  { type: 'EXAM', label: '考试', entity: 'exam' },
] as const;

interface QuizModeSwitchProps {
  title: string;
  activeType?: 'PRACTICE' | 'EXAM';
  onSelect: (type: 'PRACTICE' | 'EXAM') => void;
}

function QuizModeSwitch({ title, activeType, onSelect }: QuizModeSwitchProps) {
  return (
    <div className="inline-flex items-center">
      {QUIZ_MODE_OPTIONS.map(({ type, label, entity }, index) => {
        const isActive = activeType === type;
        const activeClass = ENTITY_VISUALS[entity].textClassName;
        return (
          <React.Fragment key={type}>
            {index > 0 ? (
              <span aria-hidden="true" className="mx-1 h-2.5 w-px bg-border/75" />
            ) : null}
            <button
              type="button"
              onClick={() => !isActive && onSelect(type)}
              aria-pressed={isActive}
              aria-label={activeType ? `将${title}设为${label}` : `作为${label}加入${title}`}
              className={cn(
                'cursor-pointer px-1 py-0.5 text-[11.5px] font-medium transition-colors',
                isActive ? activeClass : 'text-text-muted/40 hover:text-text-muted',
              )}
            >
              {label}
            </button>
          </React.Fragment>
        );
      })}
    </div>
  );
}

function ResourceOptionRow({
  resource,
  selected = false,
  onClick,
  ariaLabel,
  meta,
  action,
  className,
}: ResourceOptionRowProps) {
  const leadingContent = (
    <>
      <EntityBadge entity={getResourceEntity(resource)} size="sm" />
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span
          title={resource.title}
          className={cn(
            'min-w-0 truncate text-[13px] leading-5 text-foreground',
            selected ? 'font-medium' : 'font-normal',
          )}
        >
          {resource.title}
        </span>
        {meta}
      </div>
    </>
  );

  return (
    <div
      className={cn(
        'group flex h-[46px] w-full items-center gap-2.5 rounded-lg px-2.5 text-left transition-colors',
        className,
      )}
    >
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          aria-label={ariaLabel ?? `加入${resource.title}`}
          className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
        >
          {leadingContent}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-3 text-left">{leadingContent}</div>
      )}
      {action ? <div className="flex shrink-0 items-center gap-1.5">{action}</div> : null}
    </div>
  );
}

export function TaskResourceLibraryPanel({
  resourceTypeFilter,
  onResourceTypeFilterChange,
  availableResources,
  selectedResources,
  isLoading,
  resourceSearch,
  onResourceSearchChange,
  onResourceAdd,
  onResourceRemove,
  onQuizTypeToggle,
  onResourcesClear,
  onDone,
  totalResourceCount,
  pageSize,
  safeCurrentPage,
  showPagination,
  onPageChange,
}: TaskResourceLibraryPanelProps) {
  const selectedDocumentCount = selectedResources.filter(
    (item) => item.resourceType === 'DOCUMENT',
  ).length;
  const selectedQuizCount = selectedResources.length - selectedDocumentCount;

  const hasPagination = showPagination && totalResourceCount > pageSize;
  const selectedMap = React.useMemo(
    () => new Map(selectedResources.map((item) => [`${item.resourceType}:${item.id}`, item])),
    [selectedResources],
  );

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-border/70 px-5 pr-11">
        <span className="text-[14px] font-semibold text-foreground">添加任务资源</span>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-border/70 md:grid-cols-[minmax(0,1.25fr)_minmax(0,0.95fr)] md:divide-x md:divide-y-0">
        {/* 左栏：可选资源库 */}
        <div className="flex min-h-0 flex-col bg-background">
          <div className="flex h-[58px] shrink-0 items-center gap-2 px-5">
            <SearchInput
              placeholder="搜索资料或试卷..."
              value={resourceSearch}
              onChange={onResourceSearchChange}
              className="min-w-0 flex-1"
              inputClassName={cn(
                'h-9 rounded-lg text-[12px] placeholder:text-text-muted/50',
                QUIET_OUTLINE_FIELD_CLASSNAME,
              )}
            />
            <SegmentedControl
              options={FILTER_OPTIONS}
              value={resourceTypeFilter}
              onChange={(value) => onResourceTypeFilterChange(value as ResourceFilterType)}
              size="sm"
              className="shrink-0 [&>div]:h-9 [&>div]:rounded-lg [&>div]:p-0.5 [&_button]:h-full [&_button]:rounded-md [&_button]:px-2.5 [&_button]:text-[12px] [&_button]:font-medium"
            />
          </div>

          <div className="min-h-0 flex-1 px-2.5 pb-3">
            <ScrollContainer className="h-full overflow-y-auto">
              {isLoading ? (
                <div className="space-y-1">
                  {Array.from({ length: pageSize }).map((_, index) => (
                    <div
                      key={index}
                      className="flex h-[46px] items-center gap-3 rounded-xl px-2.5 animate-pulse"
                    >
                      <div className="h-6 w-6 shrink-0 rounded-[6px] bg-muted" />
                      <div className="h-3.5 w-3/5 rounded bg-muted" />
                    </div>
                  ))}
                </div>
              ) : availableResources.length === 0 ? (
                <div className="flex h-full min-h-[160px] flex-col items-center justify-center text-text-muted">
                  <FileCheck
                    aria-hidden="true"
                    strokeWidth={1.6}
                    className="mb-2.5 h-6 w-6 text-text-muted/50"
                  />
                  <span className="text-sm font-medium">{EMPTY_COPY[resourceTypeFilter]}</span>
                </div>
              ) : (
                <div className="space-y-1">
                  {availableResources.map((resource) => {
                    const selectedItem = selectedMap.get(`${resource.resourceType}:${resource.id}`);
                    const meta =
                      renderDocumentTag(resource) ??
                      (resource.resourceType === 'QUIZ' && resource.category ? (
                        <span className="inline-flex h-5 shrink-0 items-center text-[11.5px] leading-none tabular-nums text-text-muted/75">
                          {resource.category}
                        </span>
                      ) : null);

                    return (
                      <ResourceOptionRow
                        key={`${resource.resourceType}-${resource.id}-${resource.title}`}
                        resource={selectedItem ?? resource}
                        selected={Boolean(selectedItem)}
                        className={
                          selectedItem
                            ? 'bg-primary-50/75 hover:bg-primary-50'
                            : 'hover:bg-muted/50 active:bg-muted/80'
                        }
                        ariaLabel={
                          selectedItem ? `取消选择${resource.title}` : `加入${resource.title}`
                        }
                        onClick={
                          selectedItem
                            ? () => onResourceRemove(selectedItem.uid)
                            : () =>
                                onResourceAdd(
                                  resource,
                                  resource.resourceType === 'QUIZ' ? 'PRACTICE' : undefined,
                                )
                        }
                        meta={meta}
                        action={
                          resource.resourceType === 'QUIZ' ? (
                            <QuizModeSwitch
                              title={resource.title}
                              activeType={selectedItem?.quizType}
                              onSelect={(type) => {
                                if (selectedItem) {
                                  onQuizTypeToggle?.(selectedItem.uid, type);
                                } else {
                                  onResourceAdd(resource, type);
                                }
                              }}
                            />
                          ) : undefined
                        }
                      />
                    );
                  })}
                </div>
              )}
            </ScrollContainer>
          </div>
        </div>

        {/* 右栏：已选资源 */}
        <div className="flex min-h-0 flex-col bg-muted/30">
          <div className="flex h-[58px] shrink-0 items-center justify-between px-5">
            <div className="flex items-baseline gap-1.5">
              <span className="text-[13px] font-semibold text-foreground">已选资源</span>
              <span className="text-[12px] font-medium tabular-nums text-text-muted">
                {selectedResources.length}
              </span>
            </div>
            {selectedResources.length > 0 ? (
              <div className="flex items-center gap-2.5 text-[11px]">
                <span className="font-medium text-text-muted">
                  {selectedDocumentCount} 份资料 · {selectedQuizCount} 份试卷
                </span>
                {onResourcesClear ? (
                  <>
                    <span aria-hidden="true" className="h-3 w-px bg-border/80" />
                    <Button
                      type="button"
                      variant="link"
                      size="none"
                      onClick={onResourcesClear}
                      className="cursor-pointer font-medium text-text-muted transition-colors hover:text-destructive"
                    >
                      清空
                    </Button>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="min-h-0 flex-1 px-2.5 pb-3">
            <ScrollContainer className="h-full overflow-y-auto">
              {selectedResources.length === 0 ? (
                <div className="flex h-full min-h-[160px] flex-col items-center justify-center px-4 text-center text-text-muted">
                  <Layers
                    aria-hidden="true"
                    strokeWidth={1.6}
                    className="mb-2.5 h-6 w-6 text-text-muted/50"
                  />
                  <span className="text-sm font-medium text-foreground/80">暂无已选资源</span>
                  <span className="mt-1 text-[11px] text-text-muted">
                    点击左侧资料或试卷加入，试卷可在右侧切换测验/考试
                  </span>
                </div>
              ) : (
                <div className="space-y-1">
                  {selectedResources.map((resource) => (
                    <ResourceOptionRow
                      key={resource.uid}
                      resource={resource}
                      className="hover:bg-background/70"
                      meta={renderDocumentTag(resource)}
                      action={
                        <>
                          {resource.resourceType === 'QUIZ' && onQuizTypeToggle ? (
                            <QuizModeSwitch
                              title={resource.title}
                              activeType={resource.quizType ?? 'PRACTICE'}
                              onSelect={(type) => onQuizTypeToggle(resource.uid, type)}
                            />
                          ) : null}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 rounded-full text-text-muted/40 transition-colors group-hover:text-text-muted hover:bg-destructive/10 hover:text-destructive"
                            aria-label={`移除${resource.title}`}
                            onClick={(event) => {
                              event.stopPropagation();
                              onResourceRemove(resource.uid);
                            }}
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      }
                    />
                  ))}
                </div>
              )}
            </ScrollContainer>
          </div>
        </div>
      </div>

      <div className="flex h-[52px] shrink-0 items-center justify-between gap-4 border-t border-border/70 bg-background px-5">
        <div>
          {hasPagination ? (
            <Pagination
              current={safeCurrentPage}
              total={totalResourceCount}
              pageSize={pageSize}
              onChange={(page) => onPageChange(page)}
              variant="compact"
              className="text-[11px]"
            />
          ) : (
            <span className="text-[11px] text-text-muted">共 {totalResourceCount} 项</span>
          )}
        </div>
        {onDone ? (
          <Button size="sm" onClick={onDone}>
            完成
          </Button>
        ) : null}
      </div>
    </div>
  );
}
