/* eslint-disable react-refresh/only-export-components */
/**
 * 业务路由注册表。
 *
 * 路径、权限、菜单元数据、导航高亮与面包屑信息集中声明在这里。
 * workbenches 同时决定菜单展示与工作台路由访问控制（未声明时默认 ['manage']）。
 */
import { lazy, type ReactElement } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  BookOpen,
  CircleHelp,
  ClipboardCheck,
  FileCheck,
  FileSearch,
  ListTodo,
  ShieldCheck,
  SquareTerminal,
  Tags,
  Users,
} from 'lucide-react';
import { matchPath, useLocation, useParams } from 'react-router-dom';
import { USER_ROLE_ASSIGN_PERMISSION } from '@/config/authorization';
import { useWorkbench } from '@/hooks/use-workbench';
import type { Workbench } from '@/types/common';

export type PermissionMode = 'all' | 'any';
export type MenuLabelResolver = string | ((workbench: Workbench) => string);

export type MenuSectionMeta = {
  key: string;
  label: string;
  order: number;
};

export type MenuMeta = {
  label: MenuLabelResolver;
  icon: LucideIcon;
  section?: MenuSectionMeta;
  order: number;
};

export type BreadcrumbTitleResolver =
  string | ((ctx: { workbench: Workbench; searchParams: URLSearchParams }) => string);

export type BusinessRouteMeta = {
  path: string;
  workbenches?: Workbench[];
  requiredPermissions?: string[];
  permissionMode?: PermissionMode;
  menu?: MenuMeta;
  /** 非菜单子路由对应的激活菜单与父级面包屑 key（如 '/tasks'） */
  activeMenu?: string;
  /** 非菜单子路由的面包屑标题（菜单路由默认使用 menu.label） */
  breadcrumbTitle?: BreadcrumbTitleResolver;
  element: ReactElement;
};

export const resolveMenuLabel = (label: MenuLabelResolver, workbench: Workbench): string =>
  typeof label === 'function' ? label(workbench) : label;

export const canAccessBusinessRoute = (
  route: Pick<BusinessRouteMeta, 'workbenches' | 'requiredPermissions' | 'permissionMode'>,
  workbench: Workbench,
  hasCapability: (permissionCode: string) => boolean,
): boolean => {
  const allowedWorkbenches = route.workbenches ?? ['manage'];
  if (!allowedWorkbenches.includes(workbench)) {
    return false;
  }
  if (workbench === 'learn') {
    return true;
  }
  if (!route.requiredPermissions?.length) {
    return true;
  }
  return route.permissionMode === 'any'
    ? route.requiredPermissions.some(hasCapability)
    : route.requiredPermissions.every(hasCapability);
};

const StudentTaskCenter = lazy(() =>
  import('@/app/routes/student-task-center').then((m) => ({ default: m.StudentTaskCenter })),
);
const TaskManagement = lazy(() =>
  import('@/features/tasks/components/task-management').then((m) => ({
    default: m.TaskManagement,
  })),
);
const TaskDetail = lazy(() =>
  import('@/features/tasks/components/task-detail').then((m) => ({ default: m.TaskDetail })),
);
const TaskForm = lazy(() =>
  import('@/features/tasks/components/task-form/task-form').then((m) => ({ default: m.TaskForm })),
);
const TaskPreviewPage = lazy(() =>
  import('@/app/routes/tasks/task-preview').then((m) => ({ default: m.TaskPreviewPage })),
);

const KnowledgeCenter = lazy(() =>
  import('@/app/routes/knowledge/knowledge-page').then((m) => ({ default: m.KnowledgeCenterPage })),
);
const TagManagementPage = lazy(() =>
  import('@/features/tags/components/tag-management-page').then((m) => ({
    default: m.TagManagementPage,
  })),
);

const QuizManagementPage = lazy(() =>
  import('@/features/quizzes/components/quiz-management-page').then((m) => ({
    default: m.QuizManagementPage,
  })),
);
const QuizForm = lazy(() =>
  import('@/features/quizzes/components/quiz-form').then((m) => ({ default: m.QuizForm })),
);
const QuestionManagementPage = lazy(() =>
  import('@/features/questions/components/question-management-page').then((m) => ({
    default: m.QuestionManagementPage,
  })),
);
const QuestionFormPage = lazy(() =>
  import('@/features/questions/components/question-form-page').then((m) => ({
    default: m.QuestionFormPage,
  })),
);

const SpotCheckList = lazy(() =>
  import('@/features/spot-checks/components/spot-check-list').then((m) => ({
    default: m.SpotCheckList,
  })),
);
const SpotCheckForm = lazy(() =>
  import('@/features/spot-checks/components/spot-check-form').then((m) => ({
    default: m.SpotCheckForm,
  })),
);

const UserList = lazy(() =>
  import('@/features/users/components/user-list').then((m) => ({ default: m.UserList })),
);
const AuthorizationCenterPage = lazy(() =>
  import('@/features/authorization/components/authorization-center-page').then((m) => ({
    default: m.AuthorizationCenterPage,
  })),
);
const ActivityLogsPanel = lazy(() =>
  import('@/features/activity-logs/components/activity-logs-panel').then((m) => ({
    default: m.ActivityLogsPanel,
  })),
);

const QuizPlayer = lazy(() =>
  import('@/features/quiz-attempts/components/quiz-player').then((m) => ({
    default: m.QuizPlayer,
  })),
);
const GradingCenterPage = lazy(() =>
  import('@/features/grading/components/grading-center-page').then((m) => ({
    default: m.GradingCenterPage,
  })),
);

const EXECUTION_SECTION: MenuSectionMeta = { key: 'execution', label: '教学执行', order: 10 };
const CONTENT_SECTION: MenuSectionMeta = { key: 'content', label: '内容资产', order: 20 };
const SYSTEM_SECTION: MenuSectionMeta = { key: 'system', label: '系统管理', order: 30 };

const TaskRoutePage = () => {
  const workbench = useWorkbench();
  return workbench === 'learn' ? <StudentTaskCenter /> : <TaskManagement />;
};

const KeyedTaskForm = () => {
  const { id } = useParams<{ id: string }>();
  return <TaskForm key={id ?? 'create'} />;
};

const KeyedTaskPreviewPage = () => {
  const { id } = useParams<{ id: string }>();
  return <TaskPreviewPage key={id ?? 'preview'} />;
};

const KeyedQuizForm = () => {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const mode = location.pathname.endsWith('/preview') ? 'preview' : id ? 'edit' : 'create';
  return <QuizForm key={`${mode}-${id ?? 'new'}`} />;
};

export const BUSINESS_ROUTE_META: BusinessRouteMeta[] = [
  {
    path: 'tasks',
    workbenches: ['learn', 'manage'],
    requiredPermissions: ['tasks.view_task'],
    menu: {
      label: (workbench) => (workbench === 'manage' ? '任务管理' : '任务中心'),
      icon: ListTodo,
      section: EXECUTION_SECTION,
      order: 10,
    },
    element: <TaskRoutePage />,
  },
  {
    path: 'tasks/create',
    requiredPermissions: ['tasks.add_task'],
    activeMenu: '/tasks',
    breadcrumbTitle: '新建任务',
    element: <KeyedTaskForm />,
  },
  {
    path: 'tasks/:id/edit',
    requiredPermissions: ['tasks.change_task'],
    activeMenu: '/tasks',
    breadcrumbTitle: '编辑任务',
    element: <KeyedTaskForm />,
  },
  {
    path: 'tasks/:id/preview',
    requiredPermissions: ['tasks.view_task_analytics', 'tasks.view_grading'],
    permissionMode: 'any',
    activeMenu: '/tasks',
    breadcrumbTitle: ({ searchParams }) =>
      searchParams.get('tab') === 'grading' ? '阅卷中心' : '进度监控',
    element: <KeyedTaskPreviewPage />,
  },
  {
    path: 'tasks/:id',
    workbenches: ['learn'],
    activeMenu: '/tasks',
    breadcrumbTitle: '任务详情',
    element: <TaskDetail />,
  },
  {
    path: 'spot-checks',
    // 学员抽查看/提交走任务中心 Tab；管理端菜单不挂学习入口。
    requiredPermissions: ['spot_checks.view_spotcheck'],
    menu: {
      label: '抽查管理',
      icon: FileSearch,
      section: EXECUTION_SECTION,
      order: 20,
    },
    element: <SpotCheckList />,
  },
  {
    path: 'spot-checks/:id/edit',
    requiredPermissions: ['spot_checks.view_spotcheck', 'spot_checks.change_spotcheck'],
    activeMenu: '/spot-checks',
    breadcrumbTitle: '抽查详情',
    element: <SpotCheckForm />,
  },
  {
    path: 'grading-center',
    requiredPermissions: ['tasks.view_grading'],
    menu: {
      label: '阅卷中心',
      icon: FileCheck,
      section: EXECUTION_SECTION,
      order: 30,
    },
    element: <GradingCenterPage />,
  },
  {
    path: 'knowledge',
    workbenches: ['learn', 'manage'],
    requiredPermissions: ['knowledge.view_knowledge'],
    menu: {
      label: (workbench) => (workbench === 'learn' ? '知识中心' : '知识管理'),
      icon: BookOpen,
      section: CONTENT_SECTION,
      order: 10,
    },
    element: <KnowledgeCenter />,
  },
  {
    path: 'knowledge/:id',
    workbenches: ['learn', 'manage'],
    requiredPermissions: ['knowledge.view_knowledge'],
    activeMenu: '/knowledge',
    breadcrumbTitle: '知识详情',
    element: <KnowledgeCenter />,
  },
  {
    path: 'quizzes',
    requiredPermissions: [
      'quizzes.view_quiz',
      'quizzes.add_quiz',
      'quizzes.change_quiz',
      'quizzes.delete_quiz',
    ],
    permissionMode: 'any',
    menu: {
      label: '试卷管理',
      icon: ClipboardCheck,
      section: CONTENT_SECTION,
      order: 20,
    },
    element: <QuizManagementPage />,
  },
  {
    path: 'quizzes/create',
    requiredPermissions: ['quizzes.add_quiz'],
    activeMenu: '/quizzes',
    breadcrumbTitle: '新建试卷',
    element: <KeyedQuizForm />,
  },
  {
    path: 'quizzes/:id/preview',
    requiredPermissions: ['quizzes.view_quiz', 'questions.view_question'],
    activeMenu: '/quizzes',
    breadcrumbTitle: '试卷预览',
    element: <KeyedQuizForm />,
  },
  {
    path: 'quizzes/:id/edit',
    requiredPermissions: ['quizzes.change_quiz'],
    activeMenu: '/quizzes',
    breadcrumbTitle: '编辑试卷',
    element: <KeyedQuizForm />,
  },
  {
    path: 'questions',
    requiredPermissions: [
      'questions.view_question',
      'questions.add_question',
      'questions.change_question',
      'questions.delete_question',
    ],
    permissionMode: 'any',
    menu: {
      label: '题目管理',
      icon: CircleHelp,
      section: CONTENT_SECTION,
      order: 30,
    },
    element: <QuestionManagementPage />,
  },
  {
    path: 'questions/create',
    requiredPermissions: ['questions.add_question'],
    activeMenu: '/questions',
    breadcrumbTitle: '新建题目',
    element: <QuestionFormPage />,
  },
  {
    path: 'questions/:id/edit',
    requiredPermissions: ['questions.change_question'],
    activeMenu: '/questions',
    breadcrumbTitle: '编辑题目',
    element: <QuestionFormPage />,
  },
  {
    path: 'tags',
    requiredPermissions: ['tags.view_tag'],
    menu: {
      label: '标签管理',
      icon: Tags,
      section: CONTENT_SECTION,
      order: 40,
    },
    element: <TagManagementPage />,
  },
  {
    path: 'users',
    requiredPermissions: ['users.view_user'],
    menu: {
      label: '用户列表',
      icon: Users,
      section: SYSTEM_SECTION,
      order: 10,
    },
    element: <UserList />,
  },
  {
    path: 'authorization',
    requiredPermissions: [USER_ROLE_ASSIGN_PERMISSION],
    menu: {
      label: '角色授权',
      icon: ShieldCheck,
      section: SYSTEM_SECTION,
      order: 20,
    },
    element: <AuthorizationCenterPage />,
  },
  {
    path: 'audit-logs',
    requiredPermissions: [
      'activity_logs.view_activitylog',
      'activity_logs.change_activitylogpolicy',
    ],
    permissionMode: 'any',
    menu: {
      label: '日志审计',
      icon: SquareTerminal,
      section: SYSTEM_SECTION,
      order: 30,
    },
    element: <ActivityLogsPanel />,
  },
  {
    path: 'quiz/:id',
    workbenches: ['learn'],
    activeMenu: '/tasks',
    breadcrumbTitle: '在线答题',
    element: <QuizPlayer />,
  },
];

export const matchBusinessRoute = (pathname: string): BusinessRouteMeta | undefined =>
  BUSINESS_ROUTE_META.find((route) =>
    Boolean(matchPath({ path: `/${route.path}`, end: true }, pathname)),
  );

export const resolveActiveMenuKey = (pathname: string): string => {
  if (pathname === '/dashboard') {
    return '/dashboard';
  }
  const matched = matchBusinessRoute(pathname);
  if (!matched) {
    return '';
  }
  return matched.activeMenu ?? (matched.menu ? `/${matched.path}` : '');
};
