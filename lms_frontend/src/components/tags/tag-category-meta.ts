import { Box, Layers, Monitor } from 'lucide-react';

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
