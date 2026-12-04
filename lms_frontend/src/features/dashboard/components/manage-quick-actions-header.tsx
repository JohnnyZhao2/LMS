import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  ClipboardList,
  FileSearch,
  HelpCircle,
  ListTodo,
  Plus,
  type LucideIcon,
} from 'lucide-react';

import { ROUTES } from '@/config/routes';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';

interface QuickCreateAction {
  key: string;
  label: string;
  route: string;
  permission: string;
  icon: LucideIcon;
  badgeClassName: string;
}

const QUICK_CREATE_ACTIONS: QuickCreateAction[] = [
  {
    key: 'task',
    label: '学习任务',
    route: `${ROUTES.TASKS}/create`,
    permission: 'tasks.add_task',
    icon: ListTodo,
    badgeClassName: 'bg-[#F97316] text-white',
  },
  {
    key: 'knowledge',
    label: '知识文档',
    route: `${ROUTES.KNOWLEDGE}?create=1`,
    permission: 'knowledge.add_knowledge',
    icon: BookOpen,
    badgeClassName: 'bg-[#06B6D4] text-white',
  },
  {
    key: 'quiz',
    label: '测评试卷',
    route: `${ROUTES.QUIZZES}/create`,
    permission: 'quizzes.add_quiz',
    icon: ClipboardList,
    badgeClassName: 'bg-[#10B981] text-white',
  },
  {
    key: 'question',
    label: '题库题目',
    route: `${ROUTES.QUESTIONS}/create`,
    permission: 'questions.add_question',
    icon: HelpCircle,
    badgeClassName: 'bg-[#6366F1] text-white',
  },
  {
    key: 'spot-check',
    label: '抽查记录',
    route: ROUTES.SPOT_CHECKS,
    permission: 'spot_checks.add_spotcheck',
    icon: FileSearch,
    badgeClassName: 'bg-[#EC4899] text-white',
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
          {visibleActions.map((action, index) => {
            const Icon = action.icon;
            return (
              <React.Fragment key={action.key}>
                {index > 0 && (
                  <span className="mx-1.5 hidden h-5 w-px bg-border/70 sm:inline-block" aria-hidden="true" />
                )}
                <button
                  type="button"
                  onClick={() => navigate(action.route)}
                  className="group inline-flex items-center gap-2.5 rounded-xl px-3 py-1.5 text-[14px] font-medium text-slate-800 transition-colors hover:bg-slate-100/80"
                >
                  <span
                    className={cn(
                      'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg shadow-xs transition-transform duration-150 group-hover:scale-105',
                      action.badgeClassName,
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" strokeWidth={2.2} />
                  </span>
                  <span className="whitespace-nowrap">{action.label}</span>
                  <Plus className="h-3.5 w-3.5 text-slate-400 transition-colors group-hover:text-slate-700" strokeWidth={2.2} />
                </button>
              </React.Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
};
