'use client';

import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import CategoryMark from '@/components/UI/CategoryMark';
import CustomTours from '@/components/UI/CustomTours';
import { CATEGORY_STYLES } from '@/lib/categoryStyles';
import { useTimelineStore } from '@/store/useTimelineStore';
import { CATEGORIES, REGIONS, type HistoricalEvent } from '@/types/event';

interface TopBarProps {
  /** Every event, used by the custom-tour builder */
  allEvents: HistoricalEvent[];
}

const REGION_OPTIONS: readonly string[] = ['All', ...REGIONS];

/** Shared control look: hairline border, small radius, 44 px tall on phones. */
const control =
  'flex h-11 shrink-0 items-center gap-1.5 rounded-md border px-3 text-sm font-semibold transition-colors duration-150 md:h-8 md:px-2.5';
const idle = 'border-rule-strong bg-paper-raised text-ink-muted hover:border-ink hover:text-ink';
const on = 'border-ink bg-ink text-paper-raised';

function GroupLabel({ children }: { children: React.ReactNode }) {
  return <span className="kicker hidden shrink-0 text-ink-faint lg:inline">{children}</span>;
}

export default function TopBar({ allEvents }: TopBarProps) {
  const selectedRegion = useTimelineStore((s) => s.selectedRegion);
  const selectedCategory = useTimelineStore((s) => s.selectedCategory);
  const indiaOnly = useTimelineStore((s) => s.indiaOnly);
  const setIndiaOnly = useTimelineStore((s) => s.setIndiaOnly);
  const importance = useTimelineStore((s) => s.importance);
  const setImportance = useTimelineStore((s) => s.setImportance);
  const setSelectedRegion = useTimelineStore((s) => s.setSelectedRegion);
  const setSelectedCategory = useTimelineStore((s) => s.setSelectedCategory);

  const barRef = useRef<HTMLDivElement>(null);

  // Publish the bar's bottom edge so the event list can sit just below it.
  useEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const root = document.documentElement;
    const update = () => {
      const top = parseFloat(getComputedStyle(el).top) || 0;
      root.style.setProperty('--topbar-offset', `${el.offsetHeight + top}px`);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
      root.style.removeProperty('--topbar-offset');
    };
  }, []);

  return (
    <div ref={barRef} className="pointer-events-none absolute inset-x-0 top-0 z-30">
      <motion.header
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="pointer-events-auto w-full border-b border-rule bg-paper-raised/95 px-3 py-2 shadow-[0_1px_0_rgb(28_25_21/0.04)] md:px-5"
      >
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <h1 className="m-0 flex min-w-0 flex-1 items-center leading-none md:flex-none">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="GeoTimeline" className="h-10 w-auto md:h-11" />
          </h1>

          {/* Filters: horizontal scroll on phones, one row on wide screens */}
          <div className="no-scrollbar flex w-full items-center gap-x-5 gap-y-2 overflow-x-auto md:w-auto md:flex-1 md:flex-wrap md:overflow-visible">
            <div className="flex shrink-0 items-center gap-2">
              <CustomTours allEvents={allEvents} />
              <button
                type="button"
                onClick={() => setIndiaOnly(!indiaOnly)}
                aria-pressed={indiaOnly}
                className={`${control} ${indiaOnly ? on : idle}`}
              >
                India focus
              </button>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <GroupLabel>Show</GroupLabel>
              <div
                role="group"
                aria-label="Show major events, minor events or both"
                className="flex shrink-0 overflow-hidden rounded-md border border-rule-strong"
              >
                {(
                  [
                    ['all', 'Both'],
                    ['major', 'Major'],
                    ['minor', 'Minor'],
                  ] as const
                ).map(([value, label], i) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setImportance(value)}
                    aria-pressed={importance === value}
                    className={`h-11 px-3 text-sm font-semibold transition-colors duration-150 md:h-8 md:px-2.5 ${
                      i > 0 ? 'border-l border-rule-strong' : ''
                    } ${importance === value ? 'bg-ink text-paper-raised' : 'bg-paper-raised text-ink-muted hover:text-ink'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex shrink-0 items-center gap-2">
              <GroupLabel>Region</GroupLabel>
              <select
                value={selectedRegion}
                onChange={(e) => setSelectedRegion(e.target.value)}
                aria-label="Filter by region"
                className="h-11 rounded-md border border-rule-strong bg-paper-raised px-2 text-sm text-ink md:h-8"
              >
                {REGION_OPTIONS.map((region) => (
                  <option key={region} value={region}>
                    {region === 'All' ? 'All regions' : region}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex shrink-0 items-center gap-2">
              <GroupLabel>Subject</GroupLabel>
              <div role="group" aria-label="Filter by category" className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('All')}
                  aria-pressed={selectedCategory === 'All'}
                  className={`${control} ${selectedCategory === 'All' ? on : idle}`}
                >
                  All
                </button>
                {CATEGORIES.map((category) => {
                  const active = selectedCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setSelectedCategory(category)}
                      aria-pressed={active}
                      className={`${control} ${
                        active ? 'border-ink bg-paper-sunk text-ink shadow-[inset_0_-2px_0_var(--color-ink)]' : idle
                      }`}
                    >
                      <CategoryMark category={category} size={11} />
                      {CATEGORY_STYLES[category].label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </motion.header>
    </div>
  );
}
