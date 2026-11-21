'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, MapPin, Settings, Square, Volume2, X } from 'lucide-react';
import CategoryMark from '@/components/UI/CategoryMark';
import EventPhoto from '@/components/UI/EventPhoto';
import QuizCard from '@/components/UI/QuizCard';
import VoiceSettings from '@/components/UI/VoiceSettings';
import { boundaryForEvent, type BoundaryData } from '@/lib/boundaries';
import { CATEGORY_STYLES } from '@/lib/categoryStyles';
import { NARRATION_PAUSES, speechPlan, spokenLanguage, storyIn, titleIn } from '@/lib/narration';
import { isSpeechSupported, speak, stopSpeaking } from '@/lib/speech';
import { useTimelineStore } from '@/store/useTimelineStore';
import type { HistoricalEvent } from '@/types/event';

const DESKTOP_QUERY = '(min-width: 768px)';

function subscribeToDesktop(onChange: () => void): () => void {
  const mql = window.matchMedia(DESKTOP_QUERY);
  mql.addEventListener('change', onChange);
  return () => mql.removeEventListener('change', onChange);
}

const getDesktopSnapshot = (): boolean => window.matchMedia(DESKTOP_QUERY).matches;
const getDesktopServerSnapshot = (): boolean => true;

function useIsDesktop(): boolean {
  return useSyncExternalStore(
    subscribeToDesktop,
    getDesktopSnapshot,
    getDesktopServerSnapshot
  );
}

function formatCoordinates(lat: number, lng: number): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}° ${ns}, ${Math.abs(lng).toFixed(4)}° ${ew}`;
}

/** Kid-friendly story with a read-aloud button. Keyed by event so it resets per event. */
function StoryCard({ event }: { event: HistoricalEvent }) {
  const [speaking, setSpeaking] = useState(false);
  const [supported, setSupported] = useState(false);
  const [showVoice, setShowVoice] = useState(false);
  const language = useTimelineStore((s) => s.language);
  const voiceNames = useTimelineStore((s) => s.voiceNames);
  const voiceRate = useTimelineStore((s) => s.voiceRate);
  const speakLang = spokenLanguage(event, language);
  const cancelRef = useRef<(() => void) | null>(null);
  const story = storyIn(event, language);

  useEffect(() => setSupported(isSpeechSupported()), []);
  // Stop talking when the event changes or the drawer closes.
  useEffect(() => {
    return () => {
      cancelRef.current?.();
      stopSpeaking();
    };
  }, []);

  const toggle = () => {
    if (speaking) {
      cancelRef.current?.();
      cancelRef.current = null;
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    // The year, the title and the story, with short pauses between them
    // (in English if Hindi is wanted but the device has no Hindi voice).
    const plan = speechPlan(event, language);
    cancelRef.current = speak(plan.parts, {
      language: plan.lang,
      voiceName: voiceNames[plan.lang],
      rate: voiceRate,
      pauses: NARRATION_PAUSES,
      onEnd: () => {
        cancelRef.current = null;
        setSpeaking(false);
      },
    });
  };

  return (
    <section aria-labelledby="story-heading" className="border-t border-rule pt-4">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h3 id="story-heading" className="kicker text-ink-faint">
          Story time
        </h3>
        {supported && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggle}
              aria-pressed={speaking}
              className={`flex min-h-11 items-center gap-2 rounded-md border-2 px-3.5 text-sm font-semibold transition-colors duration-150 ${
                speaking ? 'border-ink bg-ink text-paper-raised' : 'border-ink bg-paper-raised text-ink hover:bg-ink hover:text-paper-raised'
              }`}
            >
              {speaking ? (
                <Square className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Volume2 className="h-5 w-5" aria-hidden="true" />
              )}
              {speaking ? 'Stop' : 'Listen to the story'}
            </button>
            <button
              type="button"
              onClick={() => setShowVoice(!showVoice)}
              aria-expanded={showVoice}
              aria-label="Voice settings"
              className="flex h-11 w-11 items-center justify-center rounded-md text-ink-muted hover:bg-paper-sunk hover:text-ink md:h-8 md:w-8"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
      {showVoice && <VoiceSettings showTest />}
      {speakLang === 'hi' && (
        <p className="mt-2 font-serif text-xl font-semibold text-ink" lang="hi">
          {titleIn(event, language)}
        </p>
      )}
      <p className="mt-2 max-w-[65ch] font-serif text-[1.125rem] leading-relaxed text-ink" lang={speakLang}>
        {story}
      </p>
    </section>
  );
}

interface EventDrawerProps {
  /** Events currently on the map, sorted by year (used for the earlier/later buttons) */
  events: HistoricalEvent[];
  boundaries: BoundaryData | null;
  onSelectEvent: (event: HistoricalEvent) => void;
}

export default function EventDrawer({ events, boundaries, onSelectEvent }: EventDrawerProps) {
  const selectedEvent = useTimelineStore((s) => s.selectedEvent);
  const setSelectedEvent = useTimelineStore((s) => s.setSelectedEvent);
  const isDesktop = useIsDesktop();
  // Phones: shrink the sheet to a strip so the highlighted state is fully visible.
  const [peek, setPeek] = useState(false);

  const close = () => setSelectedEvent(null);

  // Close on Escape while the drawer is open
  useEffect(() => {
    if (!selectedEvent) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedEvent(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedEvent, setSelectedEvent]);

  const style = selectedEvent ? CATEGORY_STYLES[selectedEvent.category] : null;
  const boundary = boundaryForEvent(boundaries, selectedEvent?.id ?? null);
  const index = selectedEvent ? events.findIndex((e) => e.id === selectedEvent.id) : -1;
  const earlier = index > 0 ? events[index - 1] : null;
  const later = index >= 0 && index < events.length - 1 ? events[index + 1] : null;

  // Side drawer slides on x, mobile bottom sheet slides on y.
  const hiddenPosition = isDesktop ? { x: '100%', y: 0 } : { x: 0, y: '100%' };

  return (
    <AnimatePresence>
      {selectedEvent && style && (
        <motion.aside
          key="drawer-panel"
          role="dialog"
          aria-modal="false"
          aria-label={selectedEvent.title}
          initial={hiddenPosition}
          animate={{ x: 0, y: 0 }}
          exit={hiddenPosition}
          transition={{ duration: 0.25, ease: [0.2, 0.7, 0.2, 1] }}
          className={`fixed inset-x-0 bottom-0 z-50 flex flex-col rounded-t-lg transition-[height] duration-200 ${peek ? 'h-[30vh]' : 'h-[58vh]'} border-t border-rule bg-paper-raised pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_24px_rgb(28_25_21/0.12)] md:inset-x-auto md:bottom-auto md:right-0 md:top-0 md:h-full md:w-full md:max-w-sm md:rounded-none md:border-l md:border-t-0 md:pb-0 md:shadow-[-4px_0_24px_rgb(28_25_21/0.08)]`}
        >
          {/* Bottom-sheet handle (phones only) */}
          <button
            type="button"
            onClick={() => setPeek(!peek)}
            aria-label={peek ? 'Read more about this event' : 'Show more of the map'}
            className="flex min-h-11 w-full shrink-0 items-center justify-center gap-1 text-sm font-semibold text-ink-muted md:hidden"
          >
            {peek ? <ChevronUp className="h-4 w-4" aria-hidden="true" /> : <ChevronDown className="h-4 w-4" aria-hidden="true" />}
            {peek ? 'Read more' : 'Show map'}
          </button>

          {/* Header: kicker line and close */}
          <div className="flex items-center justify-between gap-3 border-b border-rule px-5 py-2 md:px-6 md:py-3">
            <p className="kicker flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-ink-muted">
              <span className={`flex items-center gap-1.5 ${style.text}`}>
                <CategoryMark category={selectedEvent.category} size={10} />
                {style.label}
              </span>
              <span aria-hidden="true" className="text-rule-strong">/</span>
              <span className="tnum">{selectedEvent.year}</span>
              <span aria-hidden="true" className="text-rule-strong">/</span>
              <span>{selectedEvent.region}</span>
              {selectedEvent.isMajor && (
                <>
                  <span aria-hidden="true" className="text-rule-strong">/</span>
                  <span className="text-ink">Major event</span>
                </>
              )}
            </p>
            <button
              type="button"
              onClick={close}
              autoFocus
              aria-label="Close event details"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-ink-muted hover:bg-paper-sunk hover:text-ink md:h-9 md:w-9"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Scrollable body (remounted per event so it scrolls back to the top) */}
          <div key={selectedEvent.id} className="flex-1 space-y-5 overflow-y-auto px-5 pb-6 pt-4 md:px-6">
            <header>
              <h2 className="font-serif text-[1.75rem] font-semibold leading-[1.15] text-ink">{selectedEvent.title}</h2>
              <p className="mt-2 max-w-[65ch] font-serif text-lg italic leading-snug text-ink-muted">
                {selectedEvent.shortSummary}
              </p>
              <p className="mt-3 flex items-center gap-1.5 text-sm text-ink-muted">
                <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                {boundary ? `${boundary.name}, ${boundary.country}` : selectedEvent.country}
              </p>
            </header>

            <StoryCard event={selectedEvent} />

            <QuizCard event={selectedEvent} pool={events} />

            <EventPhoto event={selectedEvent} />

            <dl className="divide-y divide-rule border-y border-rule text-sm">
              <div className="flex gap-4 py-2">
                <dt className="kicker w-24 shrink-0 pt-0.5 text-ink-faint">Date</dt>
                <dd className="text-ink">{selectedEvent.dateString}</dd>
              </div>
              <div className="flex gap-4 py-2">
                <dt className="kicker w-24 shrink-0 pt-0.5 text-ink-faint">Place</dt>
                <dd className="text-ink">{selectedEvent.country}</dd>
              </div>
              <div className="flex gap-4 py-2">
                <dt className="kicker w-24 shrink-0 pt-0.5 text-ink-faint">Coordinates</dt>
                <dd className="tnum text-ink">{formatCoordinates(selectedEvent.lat, selectedEvent.lng)}</dd>
              </div>
            </dl>

            <details className="group">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-ink md:min-h-8 [&::-webkit-details-marker]:hidden">
                <ChevronRight className="h-4 w-4 transition-transform duration-150 group-open:rotate-90" aria-hidden="true" />
                Grown-up details
              </summary>
              <p className="mt-2 max-w-[65ch] text-[15px] leading-7 text-ink">{selectedEvent.fullDescription}</p>
              {boundary && (
                <p className="mt-3 text-xs leading-5 text-ink-muted">
                  The outline shows the present-day boundary of {boundary.name}, for orientation only. Borders
                  may have been different at the time, and this is not an official map.
                </p>
              )}
            </details>
          </div>

          {/* Earlier / later event buttons */}
          <div className="grid grid-cols-2 border-t border-rule">
            <button
              type="button"
              onClick={() => earlier && onSelectEvent(earlier)}
              disabled={!earlier}
              className="flex min-h-12 items-center justify-start gap-1.5 px-4 text-sm font-semibold text-ink hover:bg-paper-sunk disabled:cursor-not-allowed disabled:text-ink-faint/60 disabled:hover:bg-transparent md:px-5"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Earlier event
            </button>
            <button
              type="button"
              onClick={() => later && onSelectEvent(later)}
              disabled={!later}
              className="flex min-h-12 items-center justify-end gap-1.5 border-l border-rule px-4 text-sm font-semibold text-ink hover:bg-paper-sunk disabled:cursor-not-allowed disabled:text-ink-faint/60 disabled:hover:bg-transparent md:px-5"
            >
              Later event
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
