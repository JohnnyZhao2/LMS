import { Box, Layers, Monitor } from 'lucide-react';
import type { Tag, TagCategory } from '@/types/common';

const CATEGORY_META: Array<{ keywords: string[]; Icon: typeof Layers }> = [
  { keywords: ['系统', '分组'], Icon: Layers },
  { keywords: ['平台', '工具'], Icon: Monitor },
  { keywords: ['对象', '集群', '节点', '服务'], Icon: Box },
];

export function getTagCategoryName(category?: TagCategory | null): string {
  return category?.name?.trim() || '';
}

export function getCategorySortKey(category?: TagCategory | null): number {
  return category ? category.sort_order : Number.MAX_SAFE_INTEGER;
}

export function getTagCategoryIcon(categoryName?: string): typeof Layers | null {
  const cat = (categoryName || '').trim();
  if (!cat) return null;
  const matched = CATEGORY_META.find((m) => m.keywords.some((k) => cat.includes(k)));
  return matched?.Icon ?? null;
}

export interface TagCategoryGroup {
  category: TagCategory | null;
  label: string;
  tags: Tag[];
}

export function groupTagsByCategory(list: Tag[]): TagCategoryGroup[] {
  const map = new Map<string, TagCategoryGroup>();
  for (const tag of list) {
    const cat = tag.category ?? null;
    const key = cat ? String(cat.id) : '__uncategorized__';
    const existing = map.get(key);
    if (existing) {
      existing.tags.push(tag);
    } else {
      map.set(key, {
        category: cat,
        label: cat?.name || '其他',
        tags: [tag],
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => {
    const orderDiff = getCategorySortKey(a.category) - getCategorySortKey(b.category);
    if (orderDiff !== 0) return orderDiff;
    if (!a.category && b.category) return 1;
    if (a.category && !b.category) return -1;
    return (a.category?.id ?? 0) - (b.category?.id ?? 0);
  });
}
