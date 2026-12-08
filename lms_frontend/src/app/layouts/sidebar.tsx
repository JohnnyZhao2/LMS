import * as React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeftToLine, ArrowRightFromLine, ChevronLeft } from 'lucide-react';
import { type MenuItem, useRoleMenuSections } from '@/app/navigation/use-role-menu';
import { resolveActiveMenuKey } from '@/app/route-registry';
import { WorkspaceUserControls } from '@/app/layouts/workspace-user-controls';
import { useWorkbench } from '@/hooks/use-workbench';
import { cn } from '@/lib/utils';
import { ScrollContainer } from '@/components/ui/scroll-container';
import { Tooltip } from '@/components/ui/tooltip';
import { BrandMark } from '@/app/layouts/brand-mark';

interface SidebarProps {
  onClose?: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  onClose,
  collapsed = false,
  onToggleCollapse,
}) => {
  const workbench = useWorkbench();
  const navigate = useNavigate();
  const location = useLocation();
  const menuSections = useRoleMenuSections(workbench);

  const activeMenuKey = React.useMemo(
    () => resolveActiveMenuKey(location.pathname),
    [location.pathname],
  );

  const handleNavClick = (path: string) => {
    navigate(path);
    onClose?.();
  };

  const renderMenuIcon = (icon: React.ReactNode, isActive: boolean) => {
    if (!React.isValidElement<{ className?: string }>(icon)) {
      return icon;
    }

    return React.cloneElement(icon, {
      className: cn(
        'h-[18px] w-[18px]',
        isActive ? 'text-slate-950' : 'text-text-muted group-hover:text-slate-800',
      ),
    });
  };

  const renderNavItem = (item: MenuItem) => {
    const isActive = activeMenuKey === item.key;

    const button = (
      <button
        key={item.key}
        type="button"
        onClick={() => handleNavClick(item.key)}
        aria-current={isActive ? 'page' : undefined}
        className={cn(
          'group flex h-10 w-full items-center rounded-lg transition-colors',
          collapsed ? 'justify-center px-0' : 'gap-2.5 px-3 text-left',
          isActive
            ? 'bg-slate-100/90 text-slate-950'
            : 'text-text-muted hover:bg-slate-100/60 hover:text-slate-900',
        )}
      >
        <span className="flex h-5 w-5 shrink-0 items-center justify-center">
          {renderMenuIcon(item.icon, isActive)}
        </span>
        {!collapsed && (
          <span
            className={cn(
              'min-w-0 flex-1 truncate text-[14px] leading-5 tracking-[-0.015em]',
              isActive
                ? 'font-semibold text-slate-950'
                : 'font-medium text-slate-600 group-hover:text-slate-900',
            )}
          >
            {item.label}
          </span>
        )}
      </button>
    );

    return collapsed ? (
      <Tooltip key={item.key} title={item.label} side="right" delayDuration={120}>
        {button}
      </Tooltip>
    ) : (
      button
    );
  };

  return (
    <aside className="h-full w-full shrink-0">
      <div
        className={cn(
          'relative flex h-full flex-col overflow-visible py-5',
          collapsed ? 'px-3' : 'px-4',
        )}
      >
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="absolute right-[-15px] top-8 z-20 flex h-8 w-8 items-center justify-center rounded-lg border border-muted bg-white text-black transition-colors hover:bg-muted"
            aria-label="关闭侧边栏"
          >
            <ChevronLeft className="h-[18px] w-[18px]" />
          </button>
        )}

        {onToggleCollapse && (
          <Tooltip title={collapsed ? '展开侧边栏' : '收起侧边栏'} side="right" delayDuration={150}>
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? '展开侧边栏' : '收起侧边栏'}
              className="absolute -right-3.5 top-6 z-20 flex h-7 w-7 items-center justify-center rounded-full border border-border/70 bg-white text-text-muted shadow-sm transition-colors hover:bg-slate-50 hover:text-foreground"
            >
              {collapsed ? (
                <ArrowRightFromLine className="h-3.5 w-3.5" />
              ) : (
                <ArrowLeftToLine className="h-3.5 w-3.5" />
              )}
            </button>
          </Tooltip>
        )}

        <div className="flex h-full min-h-0 flex-col">
          <div className={cn('flex items-center', collapsed ? 'justify-center' : 'px-1')}>
            <BrandMark compact={collapsed} onNavigate={onClose} />
          </div>

          <ScrollContainer as="nav" className="mt-6 flex-1 overflow-y-auto">
            <div className={cn(collapsed ? 'space-y-3' : 'space-y-5')}>
              {menuSections.map((section, index) => (
                <section key={section.key} className="space-y-1">
                  {section.label && !collapsed && (
                    <div className="px-3 pb-1 text-[11px] font-semibold tracking-[0.04em] text-slate-400">
                      {section.label}
                    </div>
                  )}
                  {collapsed && index > 0 && <div className="mx-2 mb-2 h-px bg-border/60" />}
                  <div className="space-y-0.5">
                    {section.items.map((item) => renderNavItem(item))}
                  </div>
                </section>
              ))}
            </div>
          </ScrollContainer>

          <div className="mt-4 border-t border-border/50 pt-4">
            <WorkspaceUserControls variant={collapsed ? 'sidebar-compact' : 'sidebar'} />
          </div>
        </div>
      </div>
    </aside>
  );
};
