'use client';

import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import CustomTours from '@/components/UI/CustomTours';
import { CATEGORY_STYLES } from '@/lib/categoryStyles';
import { useTimelineStore } from '@/store/useTimelineStore';
import { CATEGORIES, REGIONS, type HistoricalEvent } from '@/types/event';

interface TopBarProps {
  /** Every event, used by the custom-tour builder */
  allEvents: HistoricalEvent[];
}

const REGION_OPTIONS: readonly string[] = ['All', ...REGIONS];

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
    <div ref={barRef} className="pointer-events-none absolute inset-x-0 top-2 z-30 flex justify-center px-2 md:top-4 md:px-4">
      <motion.header
        initial={{ opacity: 0, y: -24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 28 }}
        className="pointer-events-auto w-full min-w-0 max-w-[88rem] rounded-2xl border border-slate-600/50 bg-slate-900/90 px-3 py-2.5 shadow-xl shadow-black/30 backdrop-blur-md md:px-4 md:py-3"
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 md:gap-y-1.5">
          {/* Logo: dark-blue artwork, so it sits on a light badge to stay readable on the dark bar */}
          <div className="order-1 flex min-w-0 flex-1 items-center md:flex-none">
            <h1 className="m-0 leading-none">
              <span className="flex items-center rounded-xl bg-white px-2 py-1 shadow-md shadow-black/30">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo.png" alt="GeoTimeline" className="h-10 w-auto md:h-16" />
              </span>
            </h1>
          </div>

          {/* Filters: horizontal scroll on mobile, wrapping row on md+ */}
          <div className="no-scrollbar order-3 flex w-full items-center gap-3 overflow-x-auto py-1 md:order-2 md:w-auto md:flex-wrap md:overflow-visible md:py-0">
            <CustomTours allEvents={allEvents} />

            <button
              type="button"
              onClick={() => setIndiaOnly(!indiaOnly)}
              aria-pressed={indiaOnly}
              className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors md:py-1.5 ${
                indiaOnly
                  ? 'border-orange-400/70 bg-orange-500/20 text-orange-200'
                  : 'border-slate-700/60 bg-slate-800/40 text-slate-400 hover:border-slate-500 hover:text-slate-200'
              }`}
            >
              <span aria-hidden="true">🇮🇳</span>
              India focus
            </button>

            <div
              role="group"
              aria-label="Show major events, minor events or both"
              className="flex shrink-0 items-center overflow-hidden rounded-full border border-slate-600/70 bg-slate-800/50"
            >
              {(
                [
                  ['all', 'Both', ''],
                  ['major', 'Major', '⭐ '],
                  ['minor', 'Minor', '🔹 '],
                ] as const
              ).map(([value, label, emoji]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setImportance(value)}
                  aria-pressed={importance === value}
                  className={`px-3 py-2 text-sm font-semibold transition-colors md:py-1.5 ${
                    importance === value ? 'bg-cyan-500/30 text-cyan-50' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {emoji}
                  {label}
                </button>
              ))}
            </div>

            <label className="flex shrink-0 items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-400">
              <span className="hidden 2xl:inline">Region</span>
              <select
                value={selectedRegion}
                onChange={(e) => setSelectedRegion(e.target.value)}
                aria-label="Filter by region"
                className="rounded-lg border border-slate-700/60 bg-slate-800/80 px-3 py-2 text-sm normal-case tracking-normal text-slate-100 outline-none transition-colors focus:border-cyan-400/60 md:py-1.5"
              >
                {REGION_OPTIONS.map((region) => (
                  <option key={region} value={region} className="bg-slate-900">
                    {region === 'All' ? 'All regions' : region}
                  </option>
                ))}
              </select>
            </label>

            <div
              role="group"
              aria-label="Filter by category"
              className="flex shrink-0 items-center gap-2 md:flex-wrap"
            >
              <button
                type="button"
                onClick={() => setSelectedCategory('All')}
                aria-pressed={selectedCategory === 'All'}
                className={`shrink-0 rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors md:py-1.5 ${
                  selectedCategory === 'All'
                    ? 'border-slate-300/60 bg-slate-100/15 text-slate-50'
                    : 'border-slate-700/60 bg-slate-800/40 text-slate-400 hover:border-slate-500 hover:text-slate-200'
                }`}
              >
                All
              </button>
              {CATEGORIES.map((category) => {
                const style = CATEGORY_STYLES[category];
                const active = selectedCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setSelectedCategory(category)}
                    aria-pressed={active}
                    className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors md:py-1.5 ${
                      active
                        ? style.pillActive
                        : 'border-slate-700/60 bg-slate-800/40 text-slate-400 hover:border-slate-500 hover:text-slate-200'
                    }`}
                  >
                    <span aria-hidden="true">{style.emoji}</span>
                    {style.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </motion.header>
    </div>
  );
}
