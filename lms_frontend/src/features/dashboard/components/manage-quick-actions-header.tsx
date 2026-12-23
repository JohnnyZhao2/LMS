import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';

import { EntityBadge } from '@/components/common/icon-box';
import type { EntityVisualKey } from '@/config/entity-visuals';
import { ROUTES } from '@/config/routes';
import { useAuth } from '@/lib/auth';

interface QuickCreateAction {
  key: string;
  entity: EntityVisualKey;
  label: string;
  route: string;
  permission: string;
}

const QUICK_CREATE_ACTIONS: QuickCreateAction[] = [
  {
    key: 'task',
    entity: 'task',
    label: '学习任务',
    route: `${ROUTES.TASKS}/create`,
    permission: 'tasks.add_task',
  },
  {
    key: 'knowledge',
    entity: 'knowledge',
    label: '知识文档',
    route: `${ROUTES.KNOWLEDGE}?create=1`,
    permission: 'knowledge.add_knowledge',
  },
  {
    key: 'quiz',
    entity: 'quiz',
    label: '测评试卷',
    route: `${ROUTES.QUIZZES}/create`,
    permission: 'quizzes.add_quiz',
  },
  {
    key: 'question',
    entity: 'question',
    label: '题库题目',
    route: `${ROUTES.QUESTIONS}?create=1`,
    permission: 'questions.add_question',
  },
  {
    key: 'spot-check',
    entity: 'spotCheck',
    label: '抽查记录',
    route: ROUTES.SPOT_CHECKS,
    permission: 'spot_checks.add_spotcheck',
  },
];

const getTimeGreeting = (): string => {
  const hour = new Date().getHours();
  if (hour < 6) return '夜深了';
  if (hour < 12) return '早上好';
  if (hour < 14) return '中午好';
  if (hour < 19) return '下午好';
  return '晚上好';
};

export const ManageQuickActionsHeader: React.FC = () => {
  const { user, hasCapability } = useAuth();
  const navigate = useNavigate();

  const visibleActions = QUICK_CREATE_ACTIONS.filter((action) => hasCapability(action.permission));
  const displayName = user?.username || '管理员';

  return (
    <div className="shrink-0 space-y-4">
      <h2 className="text-[24px] font-bold leading-tight tracking-[-0.03em] text-slate-900">
        {getTimeGreeting()}，{displayName}
      </h2>

      {visibleActions.length > 0 && (
        <div className="flex flex-wrap items-center gap-y-2 rounded-2xl border border-border/60 bg-white px-3 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          {visibleActions.map((action, index) => (
            <React.Fragment key={action.key}>
              {index > 0 && (
                <span
                  className="mx-1.5 hidden h-5 w-px bg-border/70 sm:inline-block"
                  aria-hidden="true"
                />
              )}
              <button
                type="button"
                onClick={() => navigate(action.route)}
                className="group inline-flex items-center gap-2.5 rounded-xl px-3 py-1.5 text-[14px] font-medium text-slate-800 transition-colors hover:bg-slate-100/80"
              >
                <EntityBadge entity={action.entity} size="md" hoverScale />
                <span className="whitespace-nowrap">{action.label}</span>
                <Plus
                  className="h-3.5 w-3.5 text-slate-400 transition-colors group-hover:text-slate-700"
                  strokeWidth={2.2}
                />
              </button>
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
};
