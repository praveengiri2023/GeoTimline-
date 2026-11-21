'use client';

import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown, ChevronUp, Pause, Play } from 'lucide-react';
import { MAX_YEAR, MIN_YEAR, useTimelineStore } from '@/store/useTimelineStore';

const TICK_MS = 800;

/** Friendly year windows for one-tap exploring (shown in the full bar). */
const PRESETS: ReadonlyArray<{ label: string; from: number; to: number }> = [
  { label: 'All years', from: 1900, to: 1999 },
  { label: 'Freedom struggle', from: 1900, to: 1947 },
  { label: 'Free India', from: 1947, to: 1999 },
  { label: 'World Wars', from: 1914, to: 1945 },
  { label: 'Space age', from: 1957, to: 1999 },
];

const pct = (year: number): number => (year - MIN_YEAR) / (MAX_YEAR - MIN_YEAR);
const THUMB = 28; // px, keep in sync with --thumb-w in globals.css
/** Position on the scale, matching where the browser draws the range thumb. */
const at = (year: number): string => `calc(${THUMB / 2}px + (100% - ${THUMB}px) * ${pct(year)})`;
const DECADES = Array.from({ length: 10 }, (_, i) => MIN_YEAR + i * 10);
const HALF_DECADES = DECADES.map((d) => d + 5);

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
      className="flex h-11 shrink-0 items-center gap-2 rounded-md border border-ink px-3.5 text-sm font-semibold text-ink transition-colors duration-150 hover:bg-ink hover:text-paper-raised md:h-9"
    >
      {isPlaying ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
      {isPlaying ? 'Pause' : 'Play'}
    </button>
  );

  const yearReadout = (
    <p className="flex shrink-0 items-baseline gap-2" aria-live="polite">
      <span className="kicker text-ink-faint">From</span>
      <span className={`tnum font-serif font-medium leading-none text-ink ${compact ? 'text-2xl' : 'text-3xl md:text-4xl'}`}>
        {yearFrom}
      </span>
      <span className="kicker text-ink-faint">to</span>
      <span className={`tnum font-serif font-medium leading-none text-ink ${compact ? 'text-2xl' : 'text-3xl md:text-4xl'}`}>
        {yearTo}
      </span>
    </p>
  );

  // Two-handle scale: a ruled line with decade ticks; the chosen years are a heavier band.
  const slider = (
    <div>
      <div className="relative h-11">
        <div aria-hidden="true" className="absolute top-1/2 h-px bg-ink/70" style={{ left: THUMB / 2, right: THUMB / 2 }} />
        {DECADES.map((year) => (
          <span key={year} aria-hidden="true" className="absolute top-1/2 h-3 w-px -translate-y-full bg-ink/70" style={{ left: at(year) }} />
        ))}
        {HALF_DECADES.map((year) => (
          <span key={year} aria-hidden="true" className="absolute top-1/2 h-1.5 w-px -translate-y-full bg-ink/40" style={{ left: at(year) }} />
        ))}
        <span aria-hidden="true" className="absolute top-1/2 h-3 w-px -translate-y-full bg-ink/70" style={{ left: at(MAX_YEAR) }} />
        <div
          aria-hidden="true"
          className="absolute top-1/2 h-1 -translate-y-1/2 bg-accent"
          style={{ left: at(yearFrom), width: `calc((100% - ${THUMB}px) * ${pct(yearTo) - pct(yearFrom)})` }}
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
      {!compact && (
        <div aria-hidden="true" className="relative -mt-2 h-4">
          {DECADES.map((year, i) => (
            <span
              key={year}
              className={`tnum absolute -translate-x-1/2 font-serif text-xs text-ink-muted ${i % 2 === 1 ? 'hidden sm:block' : ''}`}
              style={{ left: at(year) }}
            >
              {year}
            </span>
          ))}
        </div>
      )}
    </div>
  );

  const sizeToggle = compact ? (
    <button
      type="button"
      onClick={() => setDockCompact(false)}
      aria-label="Show quick year windows"
      aria-expanded={false}
      className="ml-auto flex h-11 shrink-0 items-center gap-1 rounded-md px-2 text-sm font-semibold text-ink-muted hover:bg-paper-sunk hover:text-ink md:h-9"
    >
      <ChevronUp className="h-4 w-4" aria-hidden="true" />
      <span className="hidden sm:inline">Quick years</span>
    </button>
  ) : (
    <button
      type="button"
      onClick={() => setDockCompact(true)}
      aria-label="Make the timeline bar smaller"
      aria-expanded
      className="ml-auto flex h-11 shrink-0 items-center gap-1 rounded-md px-2 text-sm font-semibold text-ink-muted hover:bg-paper-sunk hover:text-ink md:h-9"
    >
      <ChevronDown className="h-4 w-4" aria-hidden="true" />
      <span className="hidden sm:inline">Smaller</span>
    </button>
  );

  return (
    <div
      ref={dockRef}
      className="pointer-events-none absolute inset-x-0 bottom-2 z-30 flex justify-center px-3 md:bottom-4 md:px-4"
    >
      <motion.section
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        aria-label="Timeline controls"
        className={`pointer-events-auto w-full rounded-lg border border-rule bg-paper-raised shadow-panel ${
          compact ? 'max-w-2xl px-3 py-1.5' : 'max-w-3xl px-4 py-3 md:px-5'
        }`}
      >
        {compact ? (
          /* Small bar: play, both limits and the scale in one short row */
          <div className="flex flex-wrap items-center gap-x-4 gap-y-0 md:flex-nowrap">
            {playButton}
            {yearReadout}
            <div className="order-last w-full min-w-0 md:order-none md:flex-1">{slider}</div>
            {sizeToggle}
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {playButton}
              {yearReadout}
              {sizeToggle}
            </div>

            <div className="mt-1">{slider}</div>

            {/* One-tap year windows */}
            <div className="mt-2 flex flex-wrap items-center gap-x-1 gap-y-1 border-t border-rule pt-2">
              <span className="kicker mr-2 text-ink-faint">Quick years</span>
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
                    className={`flex min-h-11 items-baseline gap-1.5 rounded-md px-2 text-sm transition-colors duration-150 md:min-h-8 md:items-center ${
                      active
                        ? 'font-semibold text-ink underline decoration-accent decoration-2 underline-offset-4'
                        : 'text-ink-muted hover:bg-paper-sunk hover:text-ink'
                    }`}
                  >
                    {preset.label}
                    <span className="tnum hidden text-xs text-ink-faint lg:inline">
                      {preset.from}–{preset.to}
                    </span>
                  </button>
                );
              })}
              <span className="ml-auto hidden text-xs text-ink-faint xl:inline">Drag the two handles to pick the years</span>
            </div>
          </>
        )}
      </motion.section>
    </div>
  );
}
