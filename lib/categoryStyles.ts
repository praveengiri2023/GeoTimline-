import { FlaskConical, Landmark, Palette, Swords, type LucideIcon } from 'lucide-react';
import type { Category } from '@/types/event';

/**
 * Every category has a colour AND a shape, so the categories stay
 * distinguishable for colour-blind visitors and in greyscale print.
 * Colours are muted inks that pass WCAG AA (4.5:1) as text on the paper
 * background; see docs/DESIGN.md and scripts/contrast.mjs.
 */
export type CategoryShape = 'square' | 'circle' | 'triangle' | 'diamond';

export interface CategoryStyle {
  label: string;
  /** Line icon, used where there is room for a picture (photo placeholder) */
  Icon: LucideIcon;
  shape: CategoryShape;
  /** Ink colour of the category (keep in sync with --color-cat-* in globals.css) */
  color: string;
  /** Tailwind text class with the same colour */
  text: string;
  /** Pale tint of the colour, for backgrounds behind ink text */
  soft: string;
}

export const CATEGORY_STYLES: Record<Category, CategoryStyle> = {
  war: { label: 'War', Icon: Swords, shape: 'square', color: '#9b3426', text: 'text-cat-war', soft: '#f6e3df' },
  science: { label: 'Science', Icon: FlaskConical, shape: 'circle', color: '#2c6473', text: 'text-cat-science', soft: '#dfedf0' },
  politics: { label: 'Politics', Icon: Landmark, shape: 'triangle', color: '#80541a', text: 'text-cat-politics', soft: '#f3e8d5' },
  culture: { label: 'Culture', Icon: Palette, shape: 'diamond', color: '#6b4a86', text: 'text-cat-culture', soft: '#ebe3f2' },
};

/**
 * SVG geometry of each shape in a 0..24 box. Areas are roughly equal so no
 * category looks more important than another.
 */
export const SHAPE_SVG: Record<CategoryShape, string> = {
  square: '<rect x="4.5" y="4.5" width="15" height="15" />',
  circle: '<circle cx="12" cy="12" r="8.4" />',
  triangle: '<path d="M12 2.8 21.4 19.6H2.6Z" />',
  diamond: '<path d="M12 1.8 22.2 12 12 22.2 1.8 12Z" />',
};

/** Standalone SVG markup for a category mark (used in Leaflet marker HTML). */
export function categoryMarkSvg(category: Category, size: number, stroke: string, strokeWidth: number): string {
  const { shape, color } = CATEGORY_STYLES[category];
  return (
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">` +
    `<g fill="${color}" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linejoin="round">${SHAPE_SVG[shape]}</g></svg>`
  );
}
