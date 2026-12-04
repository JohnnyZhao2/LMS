import { useMemo } from 'react';
import type { Workbench } from '@/types/common';
import {
  getFirstAccessibleRoutePath,
  getMenuSections,
  type MenuItem,
  type MenuSection,
} from '@/app/menu-builder';
import { ROUTES } from '@/config/routes';
import { useWorkbench } from '@/hooks/use-workbench';
import { useAuth } from '@/lib/auth';

export type { MenuItem, MenuSection };

export const useRoleMenuSections = (workbench: Workbench): MenuSection[] => {
  const { hasCapability } = useAuth();
  const showManageDashboard = hasCapability('tasks.view_task_analytics');

  return useMemo(
    () => getMenuSections(workbench, hasCapability, showManageDashboard),
    [hasCapability, showManageDashboard, workbench],
  );
};

export const useRoleMenu = (workbench: Workbench): MenuItem[] => {
  const sections = useRoleMenuSections(workbench);
  return useMemo(() => sections.flatMap((section) => section.items), [sections]);
};

export const useHomePath = (): string => {
  const workbench = useWorkbench();
  const menuItems = useRoleMenu(workbench);
  return useMemo(
    () => getFirstAccessibleRoutePath(menuItems, true) ?? ROUTES.DASHBOARD,
    [menuItems],
  );
};
