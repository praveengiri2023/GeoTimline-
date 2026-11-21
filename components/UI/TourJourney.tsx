'use client';

import CategoryMark from '@/components/UI/CategoryMark';
import { CATEGORY_STYLES } from '@/lib/categoryStyles';
import { titleIn } from '@/lib/narration';
import type { Lang } from '@/lib/speech';
import { CATEGORIES, type HistoricalEvent } from '@/types/event';

/**
 * The tour as a coloured journey: one segment per stop in its category colour.
 * Visited stops are solid, the current one is tall, upcoming ones are faded.
 * Tapping a segment jumps there (keyboard users have the previous/next buttons).
 */
export default function TourJourney({
  stops,
  step,
  language,
  onJump,
}: {
  stops: HistoricalEvent[];
  step: number;
  language: Lang;
  onJump: (index: number) => void;
}) {
  const next = stops[step + 1];
  const used = CATEGORIES.filter((c) => stops.some((s) => s.category === c));

  return (
    <div className="mt-3">
      <div className="flex h-5 items-end gap-px" aria-hidden="true">
        {stops.map((stop, i) => {
          const color = CATEGORY_STYLES[stop.category].color;
          const state = i < step ? 'done' : i === step ? 'now' : 'next';
          return (
            <div
              key={stop.id}
              onClick={() => onJump(i)}
              title={`${stop.year}: ${stop.title}`}
              className="min-w-[2px] flex-1 cursor-pointer rounded-sm transition-[height,opacity] duration-200 hover:opacity-100"
              style={{
                background: color,
                height: state === 'now' ? '100%' : state === 'done' ? '55%' : '35%',
                opacity: state === 'next' ? 0.45 : 1,
                outline: state === 'now' ? '2px solid var(--color-ink)' : undefined,
                outlineOffset: 1,
              }}
            />
          );
        })}
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs">
        <p className="flex min-w-0 items-center gap-1.5 text-ink-muted" lang={language}>
          {next ? (
            <>
              <span className="kicker shrink-0 text-ink-faint">Up next</span>
              <CategoryMark category={next.category} size={10} />
              <span className="truncate font-semibold text-ink">{titleIn(next, language)}</span>
              <span className="tnum shrink-0">({next.year})</span>
            </>
          ) : (
            <span className="font-semibold text-ink">Last stop of the tour</span>
          )}
        </p>
        <ul className="flex shrink-0 items-center gap-3" aria-label="Colour key">
          {used.map((c) => (
            <li key={c} className="flex items-center gap-1 text-ink-muted">
              <CategoryMark category={c} size={10} />
              {CATEGORY_STYLES[c].label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
