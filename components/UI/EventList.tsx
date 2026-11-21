'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, ListFilter, Search, Star, X } from 'lucide-react';
import { CATEGORY_STYLES } from '@/lib/categoryStyles';
import { useTimelineStore } from '@/store/useTimelineStore';
import type { HistoricalEvent } from '@/types/event';

const DESKTOP_QUERY = '(min-width: 768px)';

function subscribeToDesktop(onChange: () => void): () => void {
  const mql = window.matchMedia(DESKTOP_QUERY);
  mql.addEventListener('change', onChange);
  return () => mql.removeEventListener('change', onChange);
}
const getDesktopSnapshot = (): boolean => window.matchMedia(DESKTOP_QUERY).matches;
const getDesktopServerSnapshot = (): boolean => false;

interface EventListProps {
  /** Events passing every filter (year, region, category, search) */
  events: HistoricalEvent[];
  onSelectEvent: (event: HistoricalEvent) => void;
}

/**
 * Clickable list of the events currently on the map. Selecting a row flies
 * the camera to the event and opens its detail drawer, exactly like clicking
 * its marker. It also works when markers overlap or are hard to tap.
 */
export default function EventList({ events, onSelectEvent }: EventListProps) {
  const selectedEvent = useTimelineStore((s) => s.selectedEvent);
  const searchQuery = useTimelineStore((s) => s.searchQuery);
  const setSearchQuery = useTimelineStore((s) => s.setSearchQuery);
  const isTourActive = useTimelineStore((s) => s.isTourActive);

  const isDesktop = useSyncExternalStore(
    subscribeToDesktop,
    getDesktopSnapshot,
    getDesktopServerSnapshot
  );
  // null = follow the screen size (open on desktop, closed on mobile)
  const [userOpen, setUserOpen] = useState<boolean | null>(null);
  // While an event is open the list folds down to its title bar, so it never
  // covers the highlighted state; one tap opens it again.
  const open = userOpen ?? (isDesktop && selectedEvent === null);
  const hasSelection = selectedEvent !== null;
  useEffect(() => setUserOpen(null), [hasSelection]);

  // Newest first, so the events that just appeared are at the top.
  const sorted = useMemo(
    () => [...events].sort((a, b) => b.year - a.year || a.title.localeCompare(b.title)),
    [events]
  );

  const activeRowRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    activeRowRef.current?.scrollIntoView({ block: 'nearest' });
  }, [selectedEvent?.id]);

  // The list steps aside during the tour, and on phones while an event is open,
  // so the highlighted state stays visible above the bottom sheet.
  if (isTourActive || (!isDesktop && selectedEvent)) return null;

  return (
    <div
      className="pointer-events-none absolute left-2 z-30 w-[min(21rem,calc(100vw-1rem))] md:left-4"
      style={{ top: 'calc(var(--topbar-offset, 7rem) + 0.75rem)' }}
    >
      <motion.section
        initial={{ opacity: 0, x: -24 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 28 }}
        aria-label="Events on the map"
        className="pointer-events-auto flex flex-col overflow-hidden rounded-2xl border border-slate-700/50 bg-slate-900/80 shadow-2xl shadow-black/40 backdrop-blur-md"
        style={{
          maxHeight:
            'max(9rem, calc(100dvh - var(--topbar-offset, 7rem) - var(--dock-offset, 12rem) - 7.5rem))',
        }}
      >
        <button
          type="button"
          onClick={() => setUserOpen(!open)}
          aria-expanded={open}
          className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left"
        >
          <span className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <ListFilter className="h-4 w-4 text-cyan-300" aria-hidden="true" />
            Events
            <span className="rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2 py-0.5 text-xs font-medium tabular-nums text-cyan-200">
              {sorted.length}
            </span>
          </span>
          <ChevronDown
            className={`h-4 w-4 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>

        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              key="event-list-body"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="flex min-h-0 flex-1 flex-col overflow-hidden border-t border-slate-700/50"
            >
              <div className="relative px-3 pb-2 pt-3">
                <Search
                  className="pointer-events-none absolute left-6 top-1/2 h-4 w-4 -translate-y-1/4 text-slate-500"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search events or countries"
                  aria-label="Search events"
                  className="w-full rounded-lg border border-slate-700/60 bg-slate-800/70 py-2 pl-9 pr-8 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-cyan-400/60"
                />
                {searchQuery !== '' && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-5 top-1/2 -translate-y-1/4 rounded p-0.5 text-slate-400 hover:text-white"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              {sorted.length === 0 ? (
                <p className="px-4 pb-4 pt-2 text-sm text-slate-400">
                  No events match these filters. Move the timeline forward or clear a filter.
                </p>
              ) : (
                <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-2">
                  {sorted.map((event) => {
                    const style = CATEGORY_STYLES[event.category];
                    const active = selectedEvent?.id === event.id;
                    return (
                      <li key={event.id}>
                        <button
                          type="button"
                          ref={active ? activeRowRef : undefined}
                          onClick={() => onSelectEvent(event)}
                          aria-current={active ? 'true' : undefined}
                          className={`group flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition-all ${
                            active
                              ? 'border-cyan-400/60 bg-cyan-500/15'
                              : 'border-transparent hover:border-slate-600/70 hover:bg-slate-800/70'
                          }`}
                        >
                          <span className="mt-0.5 w-11 shrink-0 text-base font-extrabold tabular-nums text-cyan-300">
                            {event.year}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-start gap-1.5 text-[15px] font-semibold leading-snug text-slate-100">
                              <span className="line-clamp-2">{event.title}</span>
                              {event.isMajor && (
                                <Star
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0 fill-cyan-300 text-cyan-300"
                                  aria-label="Major event"
                                />
                              )}
                            </span>
                            <span className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400">
                              <span aria-hidden="true">{style.emoji}</span>
                              <span className="truncate">{event.country}</span>
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.section>
    </div>
  );
}
