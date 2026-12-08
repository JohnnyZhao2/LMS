import React from 'react';
import { useLocation } from 'react-router-dom';
import {
  BUSINESS_ROUTE_META,
  canAccessBusinessRoute,
  matchBusinessRoute,
  resolveMenuLabel,
} from '@/app/route-registry';
import { useHomePath } from '@/app/navigation/use-role-menu';
import { BreadcrumbNav, type BreadcrumbItem } from '@/components/ui/breadcrumb-nav';
import { ROUTES } from '@/config/routes';
import { useWorkbench } from '@/hooks/use-workbench';
import { useAuth } from '@/lib/auth';
import type { Workbench } from '@/types/common';

const createBreadcrumbs = (
  pathname: string,
  searchParams: URLSearchParams,
  workbench: Workbench,
  hasCapability: (permissionCode: string) => boolean,
): BreadcrumbItem[] => {
  if (pathname === ROUTES.DASHBOARD) {
    return [{ title: '概览' }];
  }

  const matched = matchBusinessRoute(pathname);
  if (!matched) {
    return [];
  }

  if (matched.menu) {
    return [{ title: resolveMenuLabel(matched.menu.label, workbench) }];
  }

  if (!matched.breadcrumbTitle) {
    return [];
  }

  const items: BreadcrumbItem[] = [];
  if (matched.activeMenu) {
    const parentRoute = BUSINESS_ROUTE_META.find(
      (route) => `/${route.path}` === matched.activeMenu,
    );
    if (parentRoute?.menu) {
      const canOpenParent = canAccessBusinessRoute(parentRoute, workbench, hasCapability);
      items.push({
        title: resolveMenuLabel(parentRoute.menu.label, workbench),
        ...(canOpenParent ? { path: matched.activeMenu } : {}),
      });
    }
  }

  const title =
    typeof matched.breadcrumbTitle === 'function'
      ? matched.breadcrumbTitle({ workbench, searchParams })
      : matched.breadcrumbTitle;
  items.push({ title });

  return items;
};

export const GlobalBreadcrumb: React.FC = () => {
  const location = useLocation();
  const workbench = useWorkbench();
  const { hasCapability } = useAuth();
  const homePath = useHomePath();

  const searchParams = React.useMemo(() => new URLSearchParams(location.search), [location.search]);
  const items = React.useMemo(
    () => createBreadcrumbs(location.pathname, searchParams, workbench, hasCapability),
    [hasCapability, location.pathname, searchParams, workbench],
  );

  if (items.length === 0) {
    return null;
  }

  return (
    <div className="mb-4 flex min-w-0 items-center md:mb-5">
      <BreadcrumbNav items={items} homePath={homePath} />
    </div>
  );
};
