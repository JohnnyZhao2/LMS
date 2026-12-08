import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, KeyRound, LogOut, Undo2 } from 'lucide-react';
import { ROUTES } from '@/config/routes';
import { useAuth } from '@/lib/auth';
import { getRoleColor, LEARNING_WORKSPACE_VISUAL, SUPERUSER_VISUAL } from '@/lib/role-config';
import { cn } from '@/lib/utils';
import { AvatarPickerPopover } from '@/components/users/avatar-picker-popover';
import { UserAvatar } from '@/components/users/user-avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ChangeOwnPasswordDialog } from '@/features/auth/components/change-own-password-dialog';
import { useWorkspaceUserControls } from './use-workspace-user-controls';
import type { RoleCode, Workbench } from '@/types/common';

interface WorkspaceIndicatorDotProps {
  workbench: Workbench;
  managementRole?: RoleCode | null;
  isSuperuser?: boolean;
  size?: 'sm' | 'md';
}

export const RoleIndicatorDot: React.FC<WorkspaceIndicatorDotProps> = ({
  workbench,
  managementRole = null,
  isSuperuser = false,
  size = 'sm',
}) => {
  const indicatorClasses =
    workbench === 'learn'
      ? LEARNING_WORKSPACE_VISUAL
      : isSuperuser
        ? SUPERUSER_VISUAL
        : getRoleColor(managementRole ?? '');
  const containerClassName = size === 'md' ? 'h-2 w-2' : 'h-1.5 w-1.5';
  const dotClassName = 'h-1.5 w-1.5';

  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center',
        containerClassName,
      )}
    >
      <span
        className={cn(
          'absolute rounded-full blur-[2px] animate-pulse',
          containerClassName,
          indicatorClasses.glow,
        )}
      />
      <span className={cn('relative rounded-full', dotClassName, indicatorClasses.bar)} />
    </span>
  );
};

export const ImpersonationBanner: React.FC = () => {
  const { user, roles, isImpersonating, impersonator, stopImpersonation } = useAuth();
  const navigate = useNavigate();
  const [exiting, setExiting] = React.useState(false);

  if (!isImpersonating || !user) {
    return null;
  }

  const activeRoles = roles.filter((role) => role.is_active !== false).map((role) => role.name);
  const roleSummary = activeRoles.length > 0 ? activeRoles.join(' / ') : '普通学员';

  const handleExit = async () => {
    if (exiting) return;
    setExiting(true);
    try {
      await stopImpersonation();
      navigate(ROUTES.USERS);
    } finally {
      setExiting(false);
    }
  };

  return (
    <div
      role="status"
      className="z-40 flex shrink-0 items-center justify-between gap-3 border-b border-amber-400/25 bg-[#111827] px-4 py-2 text-[12.5px] text-slate-100 shadow-[0_6px_20px_rgba(15,23,42,0.14)] md:px-6"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="relative flex h-2 w-2 shrink-0">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-400" />
        </span>
        <span className="truncate">
          正在以
          <strong className="mx-1 font-semibold text-amber-300">
            {user.username}（{user.employee_id} · {roleSummary}）
          </strong>
          身份浏览
          <span className="ml-2 hidden text-slate-400 sm:inline">
            · 仅当前标签页生效{impersonator?.username ? ` · 超管 ${impersonator.username}` : ''}
          </span>
        </span>
      </div>
      <button
        type="button"
        disabled={exiting}
        onClick={() => void handleExit()}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-400/15 px-3 py-1 text-[12px] font-medium text-amber-200 transition-colors hover:bg-amber-400/25 hover:text-white disabled:opacity-50"
      >
        <Undo2 className="h-3.5 w-3.5" />
        {exiting ? '正在返回...' : '退出扮演'}
      </button>
    </div>
  );
};

interface WorkspaceUserControlsProps {
  variant: 'sidebar' | 'sidebar-compact' | 'topbar' | 'mobile-drawer';
  onWorkbenchSwitched?: () => void;
}

export const WorkspaceUserControls: React.FC<WorkspaceUserControlsProps> = ({
  variant,
  onWorkbenchSwitched,
}) => {
  const {
    workbench,
    handleMyAvatarSelect,
    handleWorkbenchChange,
    handleLogout,
    isUpdatingAvatar,
    workbenchLabel,
    workbenchOptions,
    otherWorkbenchOptions,
    managementRole,
    user,
    userInitials,
    userLabel,
  } = useWorkspaceUserControls();
  const [passwordDialogOpen, setPasswordDialogOpen] = React.useState(false);
  const isSuperuser = Boolean(user?.is_superuser);
  const displayName = userLabel || 'LMS 用户';

  const switchWorkbench = (next: Workbench) => {
    handleWorkbenchChange(next);
    onWorkbenchSwitched?.();
  };

  const renderAccountMenuContent = (side: 'right' | 'bottom' = 'bottom') => (
    <DropdownMenuContent
      side={side}
      align="end"
      sideOffset={side === 'right' ? 10 : 8}
      className="w-[188px] rounded-[14px] border border-border/70 bg-white/96 p-1.5 shadow-[0_14px_40px_rgba(15,23,42,0.12)] backdrop-blur-xl"
    >
      <div className="rounded-[10px] px-3 pb-1 pt-2">
        <div className="text-[11px] text-text-muted">
          {variant === 'sidebar-compact' ? displayName : '当前工作台'}
        </div>
        <div className="mt-1 inline-flex items-center gap-2 text-[13px] font-medium text-foreground">
          <RoleIndicatorDot
            workbench={workbench}
            managementRole={managementRole}
            isSuperuser={isSuperuser}
          />
          <span>{workbenchLabel}</span>
        </div>
      </div>
      {otherWorkbenchOptions.length > 0 && (
        <>
          {variant === 'sidebar-compact' && (
            <DropdownMenuSeparator className="my-1.5 h-px bg-border/60" />
          )}
          <div className="space-y-1">
            {otherWorkbenchOptions.map((option) => (
              <DropdownMenuItem
                key={option.value}
                onClick={() => switchWorkbench(option.value)}
                aria-label={option.label}
                className="cursor-pointer rounded-[10px] px-3 py-2 text-[13px] text-text-muted focus:bg-muted/60 focus:text-foreground"
              >
                <RoleIndicatorDot
                  workbench={option.value}
                  managementRole={managementRole}
                  isSuperuser={isSuperuser}
                />
                {variant === 'sidebar-compact' ? `切换到${option.label}` : option.label}
              </DropdownMenuItem>
            ))}
          </div>
        </>
      )}
      {user && (
        <>
          <DropdownMenuSeparator className="my-1.5 h-px bg-border/60" />
          <DropdownMenuItem
            onClick={() => setPasswordDialogOpen(true)}
            className="cursor-pointer rounded-[10px] px-3 py-2 text-[13px] text-text-muted focus:bg-muted/60 focus:text-foreground"
          >
            <KeyRound className="h-4 w-4" />
            修改密码
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => void handleLogout()}
            className="mt-1 cursor-pointer rounded-[10px] px-3 py-2 text-destructive focus:bg-destructive/8 focus:text-destructive"
          >
            <LogOut className="h-4 w-4" />
            退出登录
          </DropdownMenuItem>
        </>
      )}
    </DropdownMenuContent>
  );

  const renderQuickActionButtons = () =>
    user && (
      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          onClick={() => setPasswordDialogOpen(true)}
          aria-label="修改密码"
          title="修改密码"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-muted hover:text-black"
        >
          <KeyRound className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => void handleLogout()}
          aria-label="退出登录"
          title="退出登录"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-destructive transition-colors hover:bg-destructive-50"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    );

  return (
    <>
      {variant === 'sidebar-compact' && (
        <div className="flex flex-col items-center">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="账号与工作台"
                className="relative flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-muted"
              >
                <UserAvatar
                  avatarKey={user?.avatar_key}
                  name={userLabel || userInitials}
                  size="md"
                />
                <span className="absolute bottom-0 right-0 rounded-full bg-white p-0.5">
                  <RoleIndicatorDot
                    workbench={workbench}
                    managementRole={managementRole}
                    isSuperuser={isSuperuser}
                  />
                </span>
              </button>
            </DropdownMenuTrigger>
            {renderAccountMenuContent('right')}
          </DropdownMenu>
        </div>
      )}

      {variant === 'sidebar' && (
        <div className="flex items-center justify-between gap-2.5">
          <AvatarPickerPopover
            avatarKey={user?.avatar_key}
            name={userLabel || userInitials}
            size="lg"
            canEdit={!!user}
            isUpdating={isUpdatingAvatar}
            align="start"
            onSelectAvatar={handleMyAvatarSelect}
          />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[14px] font-medium leading-5 text-black">
              {displayName}
            </div>
            {workbenchOptions.length > 1 ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="mt-0.5 inline-flex max-w-full items-center gap-1.5 rounded-md px-1 py-0.5 text-[12px] font-medium leading-4 text-text-muted outline-none transition-colors hover:bg-muted"
                    aria-label="切换工作台"
                  >
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-text-muted" />
                    <span className="truncate">{workbenchLabel}</span>
                    <RoleIndicatorDot
                      workbench={workbench}
                      managementRole={managementRole}
                      isSuperuser={isSuperuser}
                      size="md"
                    />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="start"
                  sideOffset={6}
                  className="min-w-[132px] rounded-lg border border-border bg-white p-1 shadow-sm"
                >
                  {workbenchOptions.map((option) => (
                    <DropdownMenuItem
                      key={option.value}
                      onClick={() => switchWorkbench(option.value)}
                      className={cn(
                        'mb-1 cursor-pointer rounded-lg px-2.5 py-1.5 text-[13px] text-text-muted focus:bg-muted focus:text-black last:mb-0',
                        option.value === workbench && 'bg-muted text-black',
                      )}
                    >
                      {option.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <div className="mt-0.5 inline-flex items-center gap-1.5 text-[12px] font-medium leading-4 text-text-muted">
                <span className="truncate">{workbenchLabel}</span>
                <RoleIndicatorDot
                  workbench={workbench}
                  managementRole={managementRole}
                  isSuperuser={isSuperuser}
                  size="md"
                />
              </div>
            )}
          </div>
          {renderQuickActionButtons()}
        </div>
      )}

      {variant === 'topbar' && (
        <div className="hidden items-center gap-2 md:flex">
          <AvatarPickerPopover
            avatarKey={user?.avatar_key}
            name={userLabel || userInitials}
            size="sm"
            canEdit={!!user}
            isUpdating={isUpdatingAvatar}
            align="end"
            className="ring-1 ring-black/[0.06] shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
            onSelectAvatar={handleMyAvatarSelect}
          />
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-full px-2.5 py-1.5 text-[13px] text-foreground transition-colors outline-none hover:bg-muted/60"
              >
                <span className="max-w-[96px] truncate font-medium">{displayName}</span>
                <RoleIndicatorDot
                  workbench={workbench}
                  managementRole={managementRole}
                  isSuperuser={isSuperuser}
                />
                <ChevronDown className="h-3 w-3 shrink-0 text-text-muted" />
              </button>
            </DropdownMenuTrigger>
            {renderAccountMenuContent('bottom')}
          </DropdownMenu>
        </div>
      )}

      {variant === 'mobile-drawer' && (
        <>
          {otherWorkbenchOptions.length > 0 && (
            <div className="border-t border-border/60 pt-2">
              {otherWorkbenchOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => switchWorkbench(option.value)}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-text-muted transition-colors hover:bg-muted hover:text-foreground"
                >
                  <RoleIndicatorDot
                    workbench={option.value}
                    managementRole={managementRole}
                    isSuperuser={isSuperuser}
                  />
                  切换到{option.label}
                </button>
              ))}
            </div>
          )}
          <div className="flex items-center justify-between border-t border-border/60 pt-2">
            <div className="flex items-center gap-2">
              <AvatarPickerPopover
                avatarKey={user?.avatar_key}
                name={userLabel || userInitials}
                size="sm"
                canEdit={!!user}
                isUpdating={isUpdatingAvatar}
                align="start"
                onSelectAvatar={handleMyAvatarSelect}
              />
              <span className="text-[13px] font-medium text-black">{displayName}</span>
            </div>
            {renderQuickActionButtons()}
          </div>
        </>
      )}

      <ChangeOwnPasswordDialog open={passwordDialogOpen} onOpenChange={setPasswordDialogOpen} />
    </>
  );
};
