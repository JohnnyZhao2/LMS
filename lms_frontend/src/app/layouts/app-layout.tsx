import * as React from 'react';
import { Menu } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Sidebar } from './sidebar';
import { GlobalBreadcrumb } from './global-breadcrumb';
import { ImpersonationBanner } from './workspace-user-controls';

const SIDEBAR_COLLAPSED_KEY = 'lms.sidebar.collapsed';

const readInitialCollapsed = (): boolean => {
  try {
    return (
      typeof localStorage !== 'undefined' && localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1'
    );
  } catch {
    return false;
  }
};

interface AppLayoutProps {
  children: React.ReactNode;
}

export const AppLayout: React.FC<AppLayoutProps> = ({ children }) => {
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(readInitialCollapsed);

  const handleToggleCollapse = React.useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? '1' : '0');
      } catch {
        // ignore storage failures
      }
      return next;
    });
  }, []);

  const desktopWidthClass = sidebarCollapsed ? 'w-[72px]' : 'w-[244px]';

  return (
    <div className="flex h-dvh overflow-hidden bg-[#F6F8FC]">
      {/* Sidebar - 桌面端 */}
      <div
        className={cn(
          'hidden shrink-0 transition-[width] duration-200 lg:block',
          desktopWidthClass,
        )}
        aria-hidden="true"
      />
      <div
        className={cn(
          'fixed inset-y-0 left-0 z-30 hidden border-r border-border/50 bg-white transition-[width] duration-200 lg:block',
          desktopWidthClass,
        )}
      >
        <Sidebar collapsed={sidebarCollapsed} onToggleCollapse={handleToggleCollapse} />
      </div>

      {/* 移动端 Sidebar Overlay */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div
            className="absolute inset-0 bg-foreground/10 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative h-full w-[248px] max-w-[calc(100vw-1rem)] bg-white">
            <Sidebar onClose={() => setSidebarOpen(false)} />
          </div>
        </div>
      )}

      {/* 移动端菜单按钮 */}
      <button
        className="lg:hidden fixed left-4 top-4 z-40 flex h-10 w-10 items-center justify-center rounded-lg border border-border/70 bg-background text-text-muted shadow-[0_10px_24px_rgba(148,163,184,0.2)] backdrop-blur-sm transition-colors hover:text-foreground"
        onClick={() => setSidebarOpen(true)}
        aria-label="打开菜单"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* 主内容区 */}
      <main className="flex min-h-0 flex-1 min-w-0 flex-col overflow-hidden bg-[#F6F8FC]">
        <ImpersonationBanner />
        <div className="flex h-full w-full min-w-0 min-h-0 flex-1 flex-col overflow-hidden px-5 py-6 md:px-8 xl:px-10">
          <GlobalBreadcrumb />
          <div className="scrollbar-subtle -mx-8 -mt-4 flex min-h-0 flex-1 flex-col overflow-auto px-8 pt-4">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
};
