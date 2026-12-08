/**
 * 路由配置常量
 */
export const ROUTES = {
  LOGIN: '/login',
  DASHBOARD: '/dashboard',
  FORBIDDEN: '/403',
  AUTHORIZATION: '/authorization',
  AUDIT_LOGS: '/audit-logs',
  KNOWLEDGE: '/knowledge',
  TAGS: '/tags',
  TASKS: '/tasks',
  SPOT_CHECKS: '/spot-checks',
  QUIZZES: '/quizzes',
  QUESTIONS: '/questions',
  USERS: '/users',
  QUIZ: '/quiz',
  GRADING_CENTER: '/grading-center',
} as const;

export const resolveSafeRedirect = (redirectParam: string | null): string => {
  if (!redirectParam) {
    return ROUTES.DASHBOARD;
  }
  const trimmed = redirectParam.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith(ROUTES.LOGIN)) {
    return ROUTES.DASHBOARD;
  }
  return trimmed;
};
