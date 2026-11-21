'use client';

import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown, ChevronUp, Pause, Play } from 'lucide-react';
import { MAX_YEAR, MIN_YEAR, useTimelineStore } from '@/store/useTimelineStore';

const TICK_MS = 800;

/** Friendly year windows for one-tap exploring (shown in the full bar). */
const PRESETS: ReadonlyArray<{ emoji: string; label: string; from: number; to: number }> = [
  { emoji: '🌍', label: 'All years', from: 1900, to: 1999 },
  { emoji: '🇮🇳', label: 'Freedom struggle', from: 1900, to: 1947 },
  { emoji: '🎉', label: 'Free India', from: 1947, to: 1999 },
  { emoji: '⚔️', label: 'World Wars', from: 1914, to: 1945 },
  { emoji: '🚀', label: 'Space age', from: 1957, to: 1999 },
];

const THUMB = 30; // px, keep in sync with .dual-range in globals.css
const pct = (year: number): number => (year - MIN_YEAR) / (MAX_YEAR - MIN_YEAR);

export default function TimelineScrubber() {
  const yearFrom = useTimelineStore((s) => s.yearFrom);
  const yearTo = useTimelineStore((s) => s.yearTo);
  const isPlaying = useTimelineStore((s) => s.isPlaying);
  const isTourActive = useTimelineStore((s) => s.isTourActive);
  const compact = useTimelineStore((s) => s.dockCompact);
  const setYearFrom = useTimelineStore((s) => s.setYearFrom);
  const setYearTo = useTimelineStore((s) => s.setYearTo);
  const setYearRange = useTimelineStore((s) => s.setYearRange);
  const setIsPlaying = useTimelineStore((s) => s.setIsPlaying);
  const setDockCompact = useTimelineStore((s) => s.setDockCompact);

  const dockRef = useRef<HTMLDivElement>(null);
  // The tour controls the years itself, so the bar gets out of the way.
  const hidden = isTourActive;

  // Auto-play grows the window: the upper limit moves forward one year every
  // 800 ms while the lower limit stays put. Fresh state is read from the store
  // on every tick (no stale closures) and the timer is cleared on pause,
  // on a new play session and on unmount. Playback stops at 1999.
  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      const state = useTimelineStore.getState();
      if (state.yearTo >= MAX_YEAR) {
        state.setIsPlaying(false);
        return;
      }
      const next = state.yearTo + 1;
      state.setYearTo(next);
      if (next >= MAX_YEAR) state.setIsPlaying(false);
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [isPlaying]);

  // Never leave the store in a "playing" state once the scrubber is gone.
  useEffect(() => {
    return () => {
      useTimelineStore.getState().setIsPlaying(false);
    };
  }, []);

  // Publish the bar's height so the panels and the Leaflet attribution can sit
  // above it; remove it while the bar is hidden.
  useEffect(() => {
    const el = dockRef.current;
    if (hidden || !el) return;
    const root = document.documentElement;
    const update = () => {
      const bottom = parseFloat(getComputedStyle(el).bottom) || 0;
      root.style.setProperty('--dock-offset', `${el.offsetHeight + bottom + 4}px`);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
      root.style.removeProperty('--dock-offset');
    };
  }, [hidden]);

  if (hidden) return null;

  const handleTogglePlay = () => {
    const state = useTimelineStore.getState();
    // Pressing Play with the window already at 1999 restarts it from the lower limit.
    if (!state.isPlaying && state.yearTo >= MAX_YEAR) state.setYearTo(state.yearFrom);
    state.togglePlay();
  };

  // When both handles overlap, the one that can still move must be on top.
  const fromOnTop = yearFrom > (MIN_YEAR + MAX_YEAR) / 2;

  const playButton = (
    <button
      type="button"
      onClick={handleTogglePlay}
      aria-label={isPlaying ? 'Pause timeline' : 'Play timeline'}
      className={`flex shrink-0 items-center gap-2 rounded-full border border-cyan-300/60 bg-cyan-500/20 font-semibold text-cyan-100 transition-colors hover:bg-cyan-500/30 active:bg-cyan-500/40 ${
        compact ? 'h-11 px-4 text-sm' : 'h-14 px-5 text-base'
      }`}
    >
      {isPlaying ? <Pause className="h-5 w-5" aria-hidden="true" /> : <Play className="h-5 w-5" aria-hidden="true" />}
      {isPlaying ? 'Pause' : 'Play'}
    </button>
  );

  const yearBox = (kind: 'from' | 'to') => {
    const isFrom = kind === 'from';
    const year = isFrom ? yearFrom : yearTo;
    return (
      <div
        className={`rounded-2xl border text-center ${
          isFrom ? 'border-orange-300/50 bg-orange-500/15' : 'border-cyan-300/50 bg-cyan-500/15'
        } ${compact ? 'px-2.5 py-0.5' : 'px-4 py-1'}`}
      >
        <span
          className={`block font-bold uppercase tracking-widest ${isFrom ? 'text-orange-200' : 'text-cyan-200'} ${
            compact ? 'text-[9px]' : 'text-[10px]'
          }`}
        >
          {isFrom ? 'From' : 'To'}
        </span>
        <motion.span
          key={`${kind}-${year}`}
          initial={{ opacity: 0.4, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.15 }}
          className={`block font-extrabold tabular-nums leading-none ${isFrom ? 'text-orange-300' : 'text-cyan-300'} ${
            compact ? 'text-xl' : 'text-3xl md:text-4xl'
          }`}
        >
          {year}
        </motion.span>
      </div>
    );
  };

  // Two-handle range slider: orange = lower limit, blue = upper limit
  const slider = (
    <div className="relative h-11">
      <div className="absolute top-1/2 h-3 -translate-y-1/2 rounded-full bg-slate-700" style={{ left: THUMB / 2, right: THUMB / 2 }} />
      <div
        className="absolute top-1/2 h-3 -translate-y-1/2 rounded-full bg-gradient-to-r from-orange-400 to-cyan-400"
        style={{
          left: `calc(${THUMB / 2}px + (100% - ${THUMB}px) * ${pct(yearFrom)})`,
          width: `calc((100% - ${THUMB}px) * ${pct(yearTo) - pct(yearFrom)})`,
        }}
      />
      <input
        type="range"
        min={MIN_YEAR}
        max={MAX_YEAR}
        step={1}
        value={yearFrom}
        onChange={(e) => {
          setIsPlaying(false);
          setYearFrom(Number(e.target.value));
        }}
        aria-label="From year (lower limit)"
        className="dual-range dual-range-from"
        style={{ zIndex: fromOnTop ? 5 : 3 }}
      />
      <input
        type="range"
        min={MIN_YEAR}
        max={MAX_YEAR}
        step={1}
        value={yearTo}
        onChange={(e) => {
          setIsPlaying(false);
          setYearTo(Number(e.target.value));
        }}
        aria-label="To year (upper limit)"
        className="dual-range dual-range-to"
        style={{ zIndex: fromOnTop ? 3 : 5 }}
      />
    </div>
  );

  return (
    <div
      ref={dockRef}
      className="pointer-events-none absolute inset-x-0 bottom-2 z-30 flex justify-center px-3 md:bottom-4 md:px-4"
    >
      <motion.section
        initial={{ opacity: 0, y: 32 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 28 }}
        aria-label="Timeline controls"
        className={`pointer-events-auto w-full rounded-2xl border border-slate-600/50 bg-slate-900/90 shadow-xl shadow-black/30 backdrop-blur-md ${
          compact ? 'max-w-2xl px-3 py-2' : 'max-w-3xl px-3 py-3 md:px-5 md:py-4'
        }`}
      >
        {compact ? (
          /* Small bar: play, both limits and the slider in one short row */
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0 md:flex-nowrap">
            {playButton}
            <div className="flex items-center gap-2" aria-live="polite">
              {yearBox('from')}
              <span className="font-bold text-slate-400" aria-hidden="true">→</span>
              {yearBox('to')}
            </div>
            <div className="order-last w-full min-w-0 md:order-none md:flex-1">{slider}</div>
            <button
              type="button"
              onClick={() => setDockCompact(false)}
              aria-label="Show quick year windows"
              aria-expanded={false}
              className="ml-auto flex shrink-0 items-center gap-1 rounded-full border border-slate-600/70 bg-slate-800/70 px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-cyan-400/60 hover:text-white"
            >
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Quick years</span>
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {playButton}
              <div className="flex flex-1 items-center justify-center gap-3" aria-live="polite">
                {yearBox('from')}
                <span className="text-2xl font-bold text-slate-400" aria-hidden="true">→</span>
                {yearBox('to')}
              </div>
              <button
                type="button"
                onClick={() => setDockCompact(true)}
                aria-label="Make the timeline bar smaller"
                aria-expanded
                className="flex shrink-0 items-center gap-1 rounded-full border border-slate-600/70 bg-slate-800/70 px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-cyan-400/60 hover:text-white"
              >
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Smaller</span>
              </button>
            </div>

            <div className="mt-2">
              {slider}
              <div className="flex justify-between text-[11px] font-semibold tabular-nums text-slate-400">
                <span>{MIN_YEAR}</span>
                <span className="hidden text-slate-500 sm:inline">Drag the round handles to pick the years</span>
                <span>{MAX_YEAR}</span>
              </div>
            </div>

            {/* One-tap year windows */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 border-t border-slate-700/50 pt-3">
              {PRESETS.map((preset) => {
                const active = yearFrom === preset.from && yearTo === preset.to;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setYearRange(preset.from, preset.to);
                    }}
                    aria-pressed={active}
                    className={`flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors md:px-3 md:py-1.5 ${
                      active
                        ? 'border-cyan-300/80 bg-cyan-500/25 text-cyan-50'
                        : 'border-slate-600/70 bg-slate-800/60 text-slate-300 hover:border-slate-400 hover:text-white'
                    }`}
                  >
                    <span aria-hidden="true">{preset.emoji}</span>
                    {preset.label}
                    <span className="hidden text-xs font-normal tabular-nums opacity-70 lg:inline">
                      {preset.from}-{preset.to}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </motion.section>
    </div>
  );
}
