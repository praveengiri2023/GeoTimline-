'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, Calendar, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, MapPin, Settings, Square, Star, Volume2, X } from 'lucide-react';
import EventPhoto from '@/components/UI/EventPhoto';
import VoiceSettings from '@/components/UI/VoiceSettings';
import { boundaryForEvent, type BoundaryData } from '@/lib/boundaries';
import { CATEGORY_STYLES } from '@/lib/categoryStyles';
import { narrationParts, spokenLanguage, storyIn, titleIn } from '@/lib/narration';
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
    // Only the title and the description are read, with a pause between them.
    cancelRef.current = speak(narrationParts(event, language), {
      language: speakLang,
      voiceName: voiceNames[speakLang],
      rate: voiceRate,
      onEnd: () => {
        cancelRef.current = null;
        setSpeaking(false);
      },
    });
  };

  return (
    <div className="rounded-2xl border border-amber-300/40 bg-amber-500/10 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide text-amber-200">
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          Story time
        </span>
        {supported && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowVoice(!showVoice)}
              aria-expanded={showVoice}
              aria-label="Voice settings"
              className="rounded-full border border-amber-200/40 bg-amber-400/10 p-2 text-amber-100 transition-colors hover:bg-amber-400/25"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
            </button>
          <button
            type="button"
            onClick={toggle}
            aria-pressed={speaking}
            className="flex items-center gap-1.5 rounded-full border border-amber-200/60 bg-amber-400/20 px-3 py-1.5 text-sm font-bold text-amber-50 transition-colors hover:bg-amber-400/30 active:bg-amber-400/40"
          >
            {speaking ? (
              <Square className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
            {speaking ? 'Stop' : 'Read aloud'}
          </button>
          </div>
        )}
      </div>
      {showVoice && <VoiceSettings showTest />}
      {speakLang === 'hi' && (
        <p className="mt-2 text-xl font-bold text-amber-100">{titleIn(event, language)}</p>
      )}
      <p className="mt-2 text-lg font-semibold leading-relaxed text-white">{story}</p>
    </div>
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
          transition={{ type: 'spring', stiffness: 300, damping: 34 }}
          className={`fixed inset-x-0 bottom-0 z-50 flex flex-col rounded-t-2xl transition-[height] duration-300 ${peek ? 'h-[30vh]' : 'h-[58vh]'} border-t border-slate-600/50 bg-slate-900/95 pb-[env(safe-area-inset-bottom)] shadow-2xl shadow-black/60 backdrop-blur-xl md:inset-x-auto md:bottom-auto md:right-0 md:top-0 md:h-full md:w-full md:max-w-sm md:rounded-none md:rounded-l-3xl md:border-l md:border-t-0 md:pb-0`}
        >
          {/* Bottom-sheet grabber (mobile only) */}
          <button
            type="button"
            onClick={() => setPeek(!peek)}
            aria-label={peek ? 'Read more about this event' : 'Show more of the map'}
            className="mx-auto mt-1.5 flex shrink-0 items-center gap-1 rounded-full bg-slate-700/70 px-3 py-0.5 text-xs font-bold text-slate-100 md:hidden"
          >
            {peek ? <ChevronUp className="h-4 w-4" aria-hidden="true" /> : <ChevronDown className="h-4 w-4" aria-hidden="true" />}
            {peek ? 'Read more' : 'Show map'}
          </button>

          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-slate-700/50 px-4 py-3 md:px-6 md:py-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-bold ${style.badge}`}>
                <span aria-hidden="true">{style.emoji}</span>
                {style.label}
              </span>
              <span className="rounded-full border border-slate-500/60 bg-slate-800/70 px-3 py-1 text-sm font-bold tabular-nums text-slate-100">
                {selectedEvent.year}
              </span>
              <span className="rounded-full border border-slate-500/60 bg-slate-800/70 px-3 py-1 text-sm font-semibold text-slate-200">
                {selectedEvent.region}
              </span>
              {selectedEvent.isMajor && (
                <span className="flex items-center gap-1 rounded-full border border-cyan-300/50 bg-cyan-500/20 px-3 py-1 text-sm font-bold text-cyan-100">
                  <Star className="h-3.5 w-3.5" aria-hidden="true" />
                  Big event
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={close}
              autoFocus
              aria-label="Close event details"
              className="shrink-0 rounded-xl border border-slate-600/70 bg-slate-800/70 p-2 text-slate-200 transition-colors hover:border-slate-400 hover:text-white"
            >
              <X className="h-6 w-6" aria-hidden="true" />
            </button>
          </div>

          {/* Scrollable body (remounted per event so it scrolls back to the top) */}
          <div key={selectedEvent.id} className="flex-1 space-y-4 overflow-y-auto px-4 py-4 md:px-6">
            <div>
              <h2 className="text-2xl font-extrabold leading-tight tracking-tight text-white">
                {selectedEvent.title}
              </h2>
              <p className="mt-1 text-base font-semibold text-cyan-300">{selectedEvent.country}</p>
              {boundary && (
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-cyan-300/50 bg-cyan-500/15 px-3 py-1 text-sm font-semibold text-cyan-100">
                  <span aria-hidden="true">📍</span>
                  Happened in {boundary.name}, {boundary.country}
                </p>
              )}
            </div>

            <StoryCard event={selectedEvent} />

            <EventPhoto event={selectedEvent} />

            <dl className="space-y-2 rounded-2xl border border-slate-700/50 bg-slate-800/50 p-4 text-sm">
              <div className="flex items-center gap-2.5">
                <dt className="sr-only">Date</dt>
                <Calendar className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                <dd className="text-base font-semibold text-slate-100">{selectedEvent.dateString}</dd>
              </div>
              <div className="flex items-center gap-2.5">
                <dt className="sr-only">Coordinates</dt>
                <MapPin className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                <dd className="tabular-nums text-slate-200">
                  {formatCoordinates(selectedEvent.lat, selectedEvent.lng)}
                </dd>
              </div>
            </dl>

            <details className="rounded-2xl border border-slate-700/50 bg-slate-800/40 p-4">
              <summary className="cursor-pointer text-sm font-bold text-slate-200">Grown-up details</summary>
              <p className="mt-3 border-l-2 border-cyan-400/60 pl-3 text-sm font-medium leading-relaxed text-slate-100">
                {selectedEvent.shortSummary}
              </p>
              <p className="mt-3 text-sm leading-7 text-slate-300">{selectedEvent.fullDescription}</p>
              {boundary && (
                <p className="mt-3 text-xs text-slate-400">
                  The highlighted outline shows the present-day boundary of {boundary.name}, drawn for
                  orientation only. Borders may have been different at the time, and this is not an
                  official map.
                </p>
              )}
            </details>
          </div>

          {/* Earlier / later event buttons */}
          <div className="grid grid-cols-2 gap-3 border-t border-slate-700/50 px-4 py-3 md:px-6">
            <button
              type="button"
              onClick={() => earlier && onSelectEvent(earlier)}
              disabled={!earlier}
              className="flex items-center justify-center gap-1.5 rounded-full border border-orange-300/50 bg-orange-500/15 px-3 py-2.5 text-sm font-bold text-orange-100 transition-transform enabled:hover:scale-[1.03] enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              Earlier event
            </button>
            <button
              type="button"
              onClick={() => later && onSelectEvent(later)}
              disabled={!later}
              className="flex items-center justify-center gap-1.5 rounded-full border border-cyan-300/50 bg-cyan-500/15 px-3 py-2.5 text-sm font-bold text-cyan-100 transition-transform enabled:hover:scale-[1.03] enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-30"
            >
              Later event
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
