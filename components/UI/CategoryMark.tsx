import { CATEGORY_STYLES, type CategoryShape } from '@/lib/categoryStyles';
import type { Category } from '@/types/event';

/** Same geometry as SHAPE_SVG in lib/categoryStyles.ts, as JSX. */
function Shape({ shape }: { shape: CategoryShape }) {
  switch (shape) {
    case 'square':
      return <rect x="4.5" y="4.5" width="15" height="15" />;
    case 'circle':
      return <circle cx="12" cy="12" r="8.4" />;
    case 'triangle':
      return <path d="M12 2.8 21.4 19.6H2.6Z" />;
    case 'diamond':
      return <path d="M12 1.8 22.2 12 12 22.2 1.8 12Z" />;
  }
}

/** Small coloured shape that identifies a category next to its name. */
export default function CategoryMark({
  category,
  size = 12,
  className = '',
  color,
}: {
  category: Category;
  size?: number;
  className?: string;
  /** Override the fill, e.g. white on a coloured band */
  color?: string;
}) {
  const { shape } = CATEGORY_STYLES[category];
  const fill = color ?? CATEGORY_STYLES[category].color;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" className={`shrink-0 ${className}`}>
      <g fill={fill}>
        <Shape shape={shape} />
      </g>
    </svg>
  );
}
