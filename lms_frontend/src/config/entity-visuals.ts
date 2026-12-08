import {
  BookOpen,
  CircleHelp,
  ClipboardCheck,
  FileSearch,
  ListTodo,
  Trophy,
  type LucideIcon,
} from 'lucide-react';

export type EntityVisualKey =
  'task' | 'knowledge' | 'quiz' | 'practice' | 'exam' | 'question' | 'spotCheck';

export interface EntityVisualMeta {
  icon: LucideIcon;
  bgClassName: string;
  textClassName: string;
}

export const ENTITY_VISUALS: Record<EntityVisualKey, EntityVisualMeta> = {
  task: { icon: ListTodo, bgClassName: 'bg-[#F97316]', textClassName: 'text-[#F97316]' },
  knowledge: { icon: BookOpen, bgClassName: 'bg-[#0EA5E9]', textClassName: 'text-[#0EA5E9]' },
  quiz: { icon: ClipboardCheck, bgClassName: 'bg-[#10B981]', textClassName: 'text-[#10B981]' },
  practice: { icon: ClipboardCheck, bgClassName: 'bg-[#10B981]', textClassName: 'text-[#10B981]' },
  exam: { icon: Trophy, bgClassName: 'bg-[#F43F5E]', textClassName: 'text-[#F43F5E]' },
  question: { icon: CircleHelp, bgClassName: 'bg-[#6366F1]', textClassName: 'text-[#6366F1]' },
  spotCheck: { icon: FileSearch, bgClassName: 'bg-[#EC4899]', textClassName: 'text-[#EC4899]' },
};
