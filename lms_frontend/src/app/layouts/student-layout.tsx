import * as React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { type MenuItem, useRoleMenu } from '@/app/navigation/use-role-menu';
import { resolveActiveMenuKey } from '@/app/route-registry';
import { ImpersonationBanner, WorkspaceUserControls } from '@/app/layouts/workspace-user-controls';
import { useWorkbench } from '@/hooks/use-workbench';
import { cn } from '@/lib/utils';
import { BrandMark } from '@/app/layouts/brand-mark';

interface StudentLayoutProps {
  children: React.ReactNode;
}

const STUDENT_FRAME_CLASS = 'mx-auto w-full max-w-[1680px] px-6 md:px-8 xl:px-10';

export const StudentLayout: React.FC<StudentLayoutProps> = ({ children }) => {
  const workbench = useWorkbench();
  const navigate = useNavigate();
  const location = useLocation();
  const menuItems = useRoleMenu(workbench);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const activeMenuKey = React.useMemo(
    () => resolveActiveMenuKey(location.pathname),
    [location.pathname],
  );

  const handleNavClick = (path: string) => {
    navigate(path);
    setMobileOpen(false);
  };

  const renderNavItem = (item: MenuItem) => {
    const isActive = activeMenuKey === item.key;
    return (
      <button
        key={item.key}
        type="button"
        onClick={() => handleNavClick(item.key)}
        aria-current={isActive ? 'page' : undefined}
        className={cn(
          'relative inline-flex h-14 items-center px-2.5 text-[14px] font-medium tracking-[-0.015em] transition-colors whitespace-nowrap',
          isActive ? 'text-primary' : 'text-text-muted hover:text-foreground',
        )}
      >
        {item.label}
        {isActive && (
          <span className="absolute bottom-0 left-2.5 right-2.5 h-[2px] rounded-full bg-primary" />
        )}
      </button>
    );
  };

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#F6F8FC]">
      <div className="relative z-30 shrink-0">
        <ImpersonationBanner />
        <header className="h-14 bg-[#F6F8FC]/92 backdrop-blur-xl supports-[backdrop-filter]:bg-[#F6F8FC]/78">
          <div
            className={cn(
              STUDENT_FRAME_CLASS,
              'grid h-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4',
            )}
          >
            <BrandMark onNavigate={() => setMobileOpen(false)} />

            <nav className="hidden min-w-0 flex-1 items-center justify-center gap-1.5 px-4 md:flex xl:gap-2">
              {menuItems.map((item) => renderNavItem(item))}
            </nav>

            <div className="ml-auto flex items-center gap-3">
              <WorkspaceUserControls variant="topbar" />

              <button
                type="button"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-border/70 bg-background text-text-muted md:hidden"
                onClick={() => setMobileOpen((v) => !v)}
                aria-label="菜单"
              >
                {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {mobileOpen && (
            <div className="space-y-1 bg-[#F6F8FC]/96 px-4 py-3 backdrop-blur-xl supports-[backdrop-filter]:bg-[#F6F8FC]/84 md:hidden">
              {menuItems.map((item) => {
                const isActive = activeMenuKey === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleNavClick(item.key)}
                    className={cn(
                      'w-full rounded-lg px-3 py-2 text-left text-[14px] transition-colors',
                      isActive
                        ? 'bg-muted font-medium text-black'
                        : 'text-text-muted hover:bg-muted',
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
              <WorkspaceUserControls
                variant="mobile-drawer"
                onWorkbenchSwitched={() => setMobileOpen(false)}
              />
            </div>
          )}
        </header>
      </div>

      <main
        data-layout-scroll-container
        className="scrollbar-subtle flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto"
      >
        <div className={cn(STUDENT_FRAME_CLASS, 'flex min-h-full w-full flex-col py-6')}>
          <div className="-mt-4 flex min-h-0 flex-1 flex-col pt-4">{children}</div>
        </div>
      </main>
    </div>
  );
};
