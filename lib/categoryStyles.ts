import {
  FlaskConical,
  Landmark,
  Palette,
  Swords,
  type LucideIcon,
} from 'lucide-react';
import type { Category } from '@/types/event';

export interface CategoryStyle {
  label: string;
  Icon: LucideIcon;
  /** Friendly picture used on markers, pills and lists */
  emoji: string;
  /** Main colour of the category */
  color: string;
  /** Static badge classes (full class names so Tailwind can detect them) */
  badge: string;
  /** Filter pill classes when the category is active */
  pillActive: string;
}

export const CATEGORY_STYLES: Record<Category, CategoryStyle> = {
  war: {
    label: 'War',
    emoji: '🛡️',
    color: '#ef4444',
    Icon: Swords,
    badge: 'border-red-400/40 bg-red-500/15 text-red-300',
    pillActive:
      'border-red-400/70 bg-red-500/20 text-red-200',
  },
  science: {
    label: 'Science',
    emoji: '🔬',
    color: '#06b6d4',
    Icon: FlaskConical,
    badge: 'border-cyan-400/40 bg-cyan-500/15 text-cyan-300',
    pillActive:
      'border-cyan-400/70 bg-cyan-500/20 text-cyan-200',
  },
  politics: {
    label: 'Politics',
    emoji: '🏛️',
    color: '#f59e0b',
    Icon: Landmark,
    badge: 'border-amber-400/40 bg-amber-500/15 text-amber-300',
    pillActive:
      'border-amber-400/70 bg-amber-500/20 text-amber-200',
  },
  culture: {
    label: 'Culture',
    emoji: '🎭',
    color: '#a855f7',
    Icon: Palette,
    badge: 'border-purple-400/40 bg-purple-500/15 text-purple-300',
    pillActive:
      'border-purple-400/70 bg-purple-500/20 text-purple-200',
  },
};
