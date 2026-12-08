import type { ReactNode } from 'react';
import { LayoutGrid } from 'lucide-react';
import type { Workbench } from '@/types/common';
import {
  BUSINESS_ROUTE_META,
  canAccessBusinessRoute,
  resolveMenuLabel,
  type MenuSectionMeta,
} from './route-registry';

export interface MenuItem {
  key: string;
  icon?: ReactNode;
  label: string;
}

export interface MenuSection {
  key: string;
  label?: string;
  items: MenuItem[];
}

export const getMenuSections = (
  workbench: Workbench,
  hasCapability: (permissionCode: string) => boolean,
  showManageDashboard = true,
): MenuSection[] => {
  const sections: MenuSection[] = [];

  if (workbench === 'learn' || showManageDashboard) {
    sections.push({
      key: 'overview',
      items: [
        {
          key: '/dashboard',
          icon: <LayoutGrid className="h-4 w-4" />,
          label: '概览',
        },
      ],
    });
  }

  const buckets = new Map<
    string,
    { meta?: MenuSectionMeta; items: Array<MenuItem & { order: number }> }
  >();

  BUSINESS_ROUTE_META.forEach((route) => {
    if (!route.menu || !canAccessBusinessRoute(route, workbench, hasCapability)) {
      return;
    }

    const sectionKey =
      workbench === 'learn' ? '__learn__' : (route.menu.section?.key ?? '__default__');

    let bucket = buckets.get(sectionKey);
    if (!bucket) {
      bucket = {
        meta: workbench === 'learn' ? undefined : route.menu.section,
        items: [],
      };
      buckets.set(sectionKey, bucket);
    }

    const Icon = route.menu.icon;
    bucket.items.push({
      key: `/${route.path}`,
      icon: <Icon className="h-4 w-4" />,
      label: resolveMenuLabel(route.menu.label, workbench),
      order:
        workbench === 'learn'
          ? (route.menu.section?.order ?? 0) * 100 + route.menu.order
          : route.menu.order,
    });
  });

  Array.from(buckets.entries())
    .sort(([, left], [, right]) => (left.meta?.order ?? 0) - (right.meta?.order ?? 0))
    .forEach(([key, bucket]) => {
      const items = bucket.items
        .sort((left, right) => left.order - right.order)
        .map(({ key: itemKey, icon, label }) => ({ key: itemKey, icon, label }));
      if (items.length > 0) {
        sections.push({ key, label: bucket.meta?.label, items });
      }
    });

  return sections;
};

export const getMenuItems = (
  workbench: Workbench,
  hasCapability: (permissionCode: string) => boolean,
  showManageDashboard = true,
): MenuItem[] =>
  getMenuSections(workbench, hasCapability, showManageDashboard).flatMap(
    (section) => section.items,
  );

export const getFirstAccessibleRoutePath = (
  menuItems: MenuItem[],
  includeDashboard = false,
): string | null => {
  for (const item of menuItems) {
    if (item.key && (includeDashboard || item.key !== '/dashboard')) {
      return item.key;
    }
  }
  return null;
};
