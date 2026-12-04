import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';

import { canAccessBusinessRoute } from '@/app/route-registry';
import { Spinner } from '@/components/ui/spinner';
import { ROUTES } from '@/config/routes';
import { useSetWorkbench, useWorkbench } from '@/hooks/use-workbench';
import { useAuth } from '@/lib/auth';
import type { Workbench } from '@/types/common';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredPermissions?: string[];
  permissionMode?: 'all' | 'any';
  workbenches?: Workbench[];
}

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

export const RequireAuth: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!isAuthenticated) {
    const target = `${location.pathname}${location.search}${location.hash}`;
    const loginPath = target && target !== '/' && !target.startsWith(ROUTES.LOGIN)
      ? `${ROUTES.LOGIN}?redirect=${encodeURIComponent(target)}`
      : ROUTES.LOGIN;
    return <Navigate to={loginPath} replace />;
  }

  return <Outlet />;
};

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requiredPermissions,
  permissionMode = 'all',
  workbenches,
}) => {
  const { hasCapability, canAccessManage } = useAuth();
  const workbench = useWorkbench();
  const setWorkbench = useSetWorkbench();

  const routeMeta = { workbenches, requiredPermissions, permissionMode };
  const canAccessCurrent = canAccessBusinessRoute(routeMeta, workbench, hasCapability);
  const alternateWorkbench: Workbench = workbench === 'learn' ? 'manage' : 'learn';
  const canSwitchToAlternate = !canAccessCurrent
    && (alternateWorkbench === 'learn' || canAccessManage)
    && canAccessBusinessRoute(routeMeta, alternateWorkbench, hasCapability);

  useEffect(() => {
    if (canSwitchToAlternate) {
      setWorkbench(alternateWorkbench);
    }
  }, [alternateWorkbench, canSwitchToAlternate, setWorkbench]);

  if (canSwitchToAlternate) {
    return null;
  }

  if (!canAccessCurrent) {
    return <Navigate to={ROUTES.FORBIDDEN} replace />;
  }

  return children;
};
