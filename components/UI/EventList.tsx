'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, CircleCheck, PartyPopper, X } from 'lucide-react';
import CategoryMark from '@/components/UI/CategoryMark';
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
  const exploredIds = useTimelineStore((s) => s.explored);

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

  const explored = useMemo(() => new Set(exploredIds), [exploredIds]);
  const seen = sorted.filter((e) => explored.has(e.id)).length;
  const allSeen = sorted.length > 0 && seen === sorted.length;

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
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        aria-label="Events on the map"
        className="pointer-events-auto flex flex-col overflow-hidden rounded-lg border border-rule bg-paper-raised shadow-panel"
        style={{
          maxHeight:
            'max(9rem, calc(100dvh - var(--topbar-offset, 7rem) - var(--dock-offset, 12rem) - 7.5rem))',
        }}
      >
        <button
          type="button"
          onClick={() => setUserOpen(!open)}
          aria-expanded={open}
          className="flex min-h-11 w-full items-center justify-between gap-2 px-4 py-2.5 text-left hover:bg-paper-sunk/60"
        >
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline gap-2">
              <span className="font-serif text-lg font-semibold text-ink">Events</span>
              <span className="tnum text-sm text-ink-muted">
                {sorted.length} {sorted.length === 1 ? 'event' : 'events'}
              </span>
            </span>
            {sorted.length > 0 && (
              <span className="mt-1 flex items-center gap-2">
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper-sunk" aria-hidden="true">
                  <span
                    className="block h-full rounded-full bg-ok transition-[width] duration-300"
                    style={{ width: `${(seen / sorted.length) * 100}%` }}
                  />
                </span>
                <span className="tnum shrink-0 text-xs font-semibold text-ok">
                  You explored {seen} of {sorted.length}
                </span>
              </span>
            )}
          </span>
          <ChevronDown
            className={`h-4 w-4 text-ink-muted transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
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
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="flex min-h-0 flex-1 flex-col overflow-hidden border-t border-rule"
            >
              <div className="px-4 pb-3 pt-2.5">
                <label htmlFor="event-search" className="kicker text-ink-faint">
                  Search
                </label>
                <div className="relative mt-1">
                  <input
                    id="event-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Event, place or country"
                    aria-label="Search events"
                    className="h-10 w-full rounded-md border border-rule-strong bg-paper px-3 pr-9 text-sm text-ink placeholder:text-ink-faint focus:border-ink"
                  />
                  {searchQuery !== '' && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded text-ink-muted hover:text-ink"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              {allSeen && (
                <p className="flex items-center gap-2 border-t border-rule bg-ok-soft px-4 py-2.5 text-sm font-semibold text-ok">
                  <PartyPopper className="h-5 w-5 shrink-0" aria-hidden="true" />
                  You explored every event here! Try new years or another type.
                </p>
              )}
              {sorted.length === 0 ? (
                <p className="border-t border-rule px-4 py-3 text-sm text-ink-muted">
                  No events match these filters. Widen the years or clear a filter.
                </p>
              ) : (
                <ul className="min-h-0 flex-1 divide-y divide-rule overflow-y-auto border-t border-rule">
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
                          className={`flex w-full items-start gap-3 px-4 py-2.5 text-left transition-colors duration-150 ${
                            active ? 'bg-paper-sunk shadow-[inset_3px_0_0_var(--color-ink)]' : 'hover:bg-paper-sunk/60'
                          }`}
                        >
                          <span className="tnum w-10 shrink-0 pt-px font-serif text-base text-ink-muted">{event.year}</span>
                          <span className="min-w-0 flex-1">
                            <span className="line-clamp-2 font-serif text-[15px] font-semibold leading-snug text-ink">
                              {event.title}
                            </span>
                            <span className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-muted">
                              <CategoryMark category={event.category} size={9} />
                              <span className="truncate">
                                {style.label} · {event.country}
                              </span>
                              <span className="ml-auto flex shrink-0 items-center gap-2">
                                {event.isMajor && <span className="font-semibold text-ink">Big event</span>}
                                {explored.has(event.id) && (
                                  <span className="flex items-center gap-0.5 font-semibold text-ok">
                                    <CircleCheck className="h-4 w-4" aria-hidden="true" />
                                    Seen
                                  </span>
                                )}
                              </span>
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
