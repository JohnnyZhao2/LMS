import { Box, Layers, Monitor } from 'lucide-react';
import type { Tag } from '@/types/common';

const CAT_RANK_KEYS = ['系统', '类别', '分类', '平台', '对象'];

const CATEGORY_META: Array<{ keywords: string[]; Icon: typeof Layers }> = [
  { keywords: ['系统', '分组'], Icon: Layers },
  { keywords: ['平台', '工具'], Icon: Monitor },
  { keywords: ['对象', '集群', '节点', '服务'], Icon: Box },
];

export function getCategoryIndex(category?: string): number {
  const cat = (category || '').trim();
  if (!cat) return CATEGORY_META.length;
  const idx = CATEGORY_META.findIndex((m) => m.keywords.some((k) => cat.includes(k)));
  return idx >= 0 ? idx : CATEGORY_META.length;
}

export function getTagCategoryIcon(category?: string): typeof Layers | null {
  const idx = getCategoryIndex(category);
  return CATEGORY_META[idx]?.Icon ?? null;
}

export function groupTagsByCategory(list: Tag[]): Array<[string, Tag[]]> {
  const map = new Map<string, Tag[]>();
  for (const tag of list) {
    const cat = (tag.category || '').trim() || '其他';
    const bucket = map.get(cat);
    if (bucket) bucket.push(tag);
    else map.set(cat, [tag]);
  }
  const rank = (c: string) => {
    if (!c || c === '其他') return 5;
    const idx = CAT_RANK_KEYS.findIndex((k) => c.includes(k));
    return idx >= 0 ? (idx > 1 ? idx - 1 : idx) : 4;
  };
  return Array.from(map.entries()).sort(
    ([a], [b]) => rank(a) - rank(b) || a.localeCompare(b, 'zh-Hans-CN'),
  );
}
