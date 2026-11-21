'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import EventDrawer from '@/components/UI/EventDrawer';
import EventList from '@/components/UI/EventList';
import StoryMode from '@/components/UI/StoryMode';
import TimelineScrubber from '@/components/UI/TimelineScrubber';
import TopBar from '@/components/UI/TopBar';
import WelcomeCard from '@/components/UI/WelcomeCard';
import WorldMap from '@/components/Map/WorldMap';
import { loadBoundaries, type BoundaryData } from '@/lib/boundaries';
import { loadEvents } from '@/lib/data';
import { useTimelineStore } from '@/store/useTimelineStore';
import type { HistoricalEvent } from '@/types/event';

type LoadStatus = 'loading' | 'ready' | 'stale' | 'error';

export default function Page() {
  const [events, setEvents] = useState<HistoricalEvent[]>([]);
  const [boundaries, setBoundaries] = useState<BoundaryData | null>(null);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [problems, setProblems] = useState<string[]>([]);

  const yearFrom = useTimelineStore((s) => s.yearFrom);
  const yearTo = useTimelineStore((s) => s.yearTo);
  const selectedRegion = useTimelineStore((s) => s.selectedRegion);
  const selectedCategory = useTimelineStore((s) => s.selectedCategory);
  const searchQuery = useTimelineStore((s) => s.searchQuery);
  const indiaOnly = useTimelineStore((s) => s.indiaOnly);
  const importance = useTimelineStore((s) => s.importance);
  const isTourActive = useTimelineStore((s) => s.isTourActive);
  const tourName = useTimelineStore((s) => s.tourName);
  const tourEvents = useTimelineStore((s) => s.tourEvents);
  const selectedEvent = useTimelineStore((s) => s.selectedEvent);
  const tourEventId = useTimelineStore((s) => s.tourEventId);
  const setSelectedEvent = useTimelineStore((s) => s.setSelectedEvent);
  const setIsPlaying = useTimelineStore((s) => s.setIsPlaying);
  const stopTour = useTimelineStore((s) => s.stopTour);

  // Saved explorer progress (events seen, quiz stars) is read once the page is in the browser.
  useEffect(() => useTimelineStore.getState().hydrateProgress(), []);

  useEffect(() => {
    const controller = new AbortController();
    loadEvents(controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setEvents(result.events);
      setProblems(result.problems);
      if (result.events.length === 0) setStatus('error');
      // Events loaded but none carry the India flag: outdated data files.
      else if (!result.events.some((e) => e.indiaRelated)) setStatus('stale');
      else setStatus('ready');
    });
    // The state outlines load in parallel; the map works fine without them.
    loadBoundaries(controller.signal).then((data) => {
      if (!controller.signal.aborted) setBoundaries(data);
    });
    return () => controller.abort();
  }, []);

  // Filter: events inside the chosen year range, narrowed by India focus,
  // region, category and the search text.
  const visibleEvents = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return events.filter(
      (event) =>
        event.year >= yearFrom &&
        event.year <= yearTo &&
        (!indiaOnly || event.indiaRelated) &&
        (importance === 'all' || (importance === 'major') === event.isMajor) &&
        (selectedRegion === 'All' || event.region === selectedRegion) &&
        (selectedCategory === 'All' || event.category === selectedCategory) &&
        (needle === '' ||
          event.title.toLowerCase().includes(needle) ||
          event.country.toLowerCase().includes(needle) ||
          event.shortSummary.toLowerCase().includes(needle))
    );
  }, [events, yearFrom, yearTo, selectedRegion, selectedCategory, searchQuery, indiaOnly, importance]);

  // If a filter change removes the open event from the map, close its drawer.
  useEffect(() => {
    if (selectedEvent && !visibleEvents.some((e) => e.id === selectedEvent.id)) {
      setSelectedEvent(null);
    }
  }, [visibleEvents, selectedEvent, setSelectedEvent]);

  // The map tour visits what is on the map. If a filter change removes the stop it is
  // showing, end the tour instead of leaving it on a hidden event. (A custom tour
  // brings its own events, so filters do not affect it.)
  useEffect(() => {
    if (isTourActive && !tourName && tourEventId && !visibleEvents.some((e) => e.id === tourEventId)) stopTour();
  }, [isTourActive, tourName, tourEventId, visibleEvents, stopTour]);

  // During a custom tour the map shows exactly the tour's stops, joined by a route line.
  const customTourRunning = isTourActive && tourName !== null;
  const mapEvents = customTourRunning ? tourEvents : visibleEvents;
  const route = useMemo<Array<[number, number]> | null>(
    () => (customTourRunning ? tourEvents.map((e) => [e.lat, e.lng] as [number, number]) : null),
    [customTourRunning, tourEvents]
  );

  // Selecting an event (marker, list or earlier/later buttons) hands control
  // back to the user: it ends any running tour, pauses auto-play and opens the drawer.
  const handleSelectEvent = useCallback(
    (event: HistoricalEvent) => {
      stopTour();
      setIsPlaying(false);
      setSelectedEvent(event);
    },
    [stopTour, setIsPlaying, setSelectedEvent]
  );

  return (
    // reducedMotion="user": Framer Motion skips movement when the OS asks for reduced motion.
    <MotionConfig reducedMotion="user">
    <main className="relative h-screen w-screen overflow-hidden bg-paper">
      {/* The map gets its own stacking context so Leaflet's internal
          z-indexes can never rise above the HUD layers. */}
      <div className="absolute inset-0 isolate z-0">
        <WorldMap
          events={mapEvents}
          selectedEventId={tourEventId ?? selectedEvent?.id ?? null}
          onSelectEvent={handleSelectEvent}
          indiaFocus={indiaOnly}
          boundaries={boundaries}
          reservePanels={tourEventId === null}
          route={route}
        />
      </div>

      <TopBar allEvents={events} />
      <EventList events={visibleEvents} onSelectEvent={handleSelectEvent} />
      <StoryMode events={visibleEvents} />
      <TimelineScrubber />
      <EventDrawer events={visibleEvents} boundaries={boundaries} onSelectEvent={handleSelectEvent} />
      <WelcomeCard />

      {(status === 'error' || status === 'stale') && (
        <div
          role="alert"
          className="absolute left-1/2 top-1/2 z-[45] max-h-[80vh] w-[min(30rem,92vw)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-lg border border-rule border-t-4 border-t-accent bg-paper-raised p-6 shadow-[0_12px_48px_rgb(28_25_21/0.18)]"
        >
          <p className="font-serif text-xl font-semibold text-ink">
            {status === 'error' ? 'Could not load events' : 'Your data files are outdated'}
          </p>
          <p className="mt-1 text-sm leading-6 text-ink-muted">
            {status === 'error'
              ? 'Neither the database nor the static fallback produced any events.'
              : 'Events loaded, but none are marked as India-related, so the India focus shows nothing. This usually means db/geotimeline.db or public/data/events.json is from an older version.'}
          </p>
          {problems.length > 0 && (
            <ul className="mt-3 space-y-1 rounded-md border border-rule bg-paper p-3 font-mono text-xs text-ink">
              {problems.map((problem) => (
                <li key={problem} className="break-words">
                  {problem}
                </li>
              ))}
            </ul>
          )}
          <p className="kicker mt-4 text-ink-faint">How to fix it</p>
          <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm text-ink">
            <li>Stop the server (Ctrl+C).</li>
            <li>
              Delete the <code>.next</code> folder.
            </li>
            <li>
              Run <code>npm install</code>, then <code>npm run db:seed</code>, then <code>npm run check</code>.
            </li>
            <li>
              Start again with <code>npm run dev</code> and reload the page.
            </li>
          </ol>
          {status === 'stale' && (
            <button
              type="button"
              onClick={() => useTimelineStore.getState().setIndiaOnly(false)}
              className="mt-4 min-h-11 rounded-md border border-ink px-4 text-sm font-semibold text-ink hover:bg-ink hover:text-paper-raised"
            >
              Show world events for now
            </button>
          )}
        </div>
      )}
    </main>
    </MotionConfig>
  );
}
