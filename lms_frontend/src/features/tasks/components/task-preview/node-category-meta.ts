import type { EntityVisualKey } from '@/config/entity-visuals';
import type { TaskNodeCategory } from '@/types/task-analytics';

export const NODE_CATEGORY_META: Record<
  TaskNodeCategory,
  {
    entity: EntityVisualKey;
    label: string;
  }
> = {
  KNOWLEDGE: {
    entity: 'knowledge',
    label: '学习资料',
  },
  PRACTICE: {
    entity: 'practice',
    label: '测验',
  },
  EXAM: {
    entity: 'exam',
    label: '考试',
  },
};
