import React from 'react';
import { CheckCircle, Trophy, Users } from 'lucide-react';
import { StatCard } from '@/components/ui/stat-card';
import { PageWorkbench } from '@/components/ui/page-shell';
import { Skeleton } from '@/components/ui/skeleton';

import { useMentorDashboard } from '@/features/dashboard/api/mentor-dashboard';
import { ManageQuickActionsHeader } from './manage-quick-actions-header';

/**
 * 导师/室经理仪表盘组件
 */
export const MentorDashboard: React.FC = () => {
  const { data, isLoading } = useMentorDashboard();

  return (
    <PageWorkbench className="gap-5">
      <ManageQuickActionsHeader />

      {isLoading ? (
        <div className="grid shrink-0 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 rounded-lg" />
          ))}
        </div>
      ) : (
        <div className="grid shrink-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard
            title="学员数量"
            value={data?.summary?.total_students ?? 0}
            icon={Users}
            accentClassName="bg-primary"
            size="sm"
          />
          <StatCard
            title="任务完成率"
            value={`${data?.summary?.overall_completion_rate ?? 0}%`}
            icon={CheckCircle}
            accentClassName="bg-secondary"
            size="sm"
          />
          <StatCard
            title="平均分"
            value={data?.summary?.overall_avg_score ?? '-'}
            icon={Trophy}
            accentClassName="bg-primary-500"
            size="sm"
          />
        </div>
      )}
    </PageWorkbench>
  );
};
