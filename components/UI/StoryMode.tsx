'use client';

import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Film, Pause, Play, Settings, Shuffle, SkipBack, SkipForward, Volume2, VolumeX, X } from 'lucide-react';
import CategoryMark from '@/components/UI/CategoryMark';
import TourDetails from '@/components/UI/TourDetails';
import TourJourney from '@/components/UI/TourJourney';
import { CATEGORY_STYLES } from '@/lib/categoryStyles';
import VoiceSettings from '@/components/UI/VoiceSettings';
import { NARRATION_PAUSES, narrationParts, speechPlan, spokenLanguage, storyIn, titleIn } from '@/lib/narration';
import { isSpeechSupported, playChime, speak, stopSpeaking, unlockAudio } from '@/lib/speech';
import { useTimelineStore } from '@/store/useTimelineStore';
import type { HistoricalEvent } from '@/types/event';

/** A stop lasts at least this long (camera flight plus a short hold). */
const MIN_STEP_MS = 5500;
/** The voice starts a moment after the camera begins to move. */
const SPEAK_DELAY_MS = 700;
/** Breathing space after the voice finishes, before the next stop. */
const PAUSE_AFTER_SPEECH_MS = 1000;
/** Safety net: never wait longer than this for the voice. */
const MAX_STEP_MS = 60000;
const WORDS_PER_SECOND = 2.3;

interface StoryModeProps {
  /** Events currently on the map (all filters applied), sorted by year */
  events: HistoricalEvent[];
}

export default function StoryMode({ events }: StoryModeProps) {
  const isTourActive = useTimelineStore((s) => s.isTourActive);
  const isPlaying = useTimelineStore((s) => s.isPlaying);
  const voiceEnabled = useTimelineStore((s) => s.voiceEnabled);
  const language = useTimelineStore((s) => s.language);
  const voiceNames = useTimelineStore((s) => s.voiceNames);
  const voiceRate = useTimelineStore((s) => s.voiceRate);
  const startTour = useTimelineStore((s) => s.startTour);
  const stopTour = useTimelineStore((s) => s.stopTour);
  const setVoiceEnabled = useTimelineStore((s) => s.setVoiceEnabled);

  // The tour visits the events it was started with (what was on the map, or a custom tour).
  const tourList = useTimelineStore((s) => s.tourEvents);
  const step = useTimelineStore((s) => s.tourStep);
  const setStep = useTimelineStore((s) => s.setTourStep);
  const tourName = useTimelineStore((s) => s.tourName);
  const paused = useTimelineStore((s) => s.tourPaused);
  const setPaused = useTimelineStore((s) => s.setTourPaused);
  const [showVoiceSettings, setShowVoiceSettings] = useState(false);

  // Speech support is only known in the browser; start false so the
  // server-rendered and first client render match.
  const [supported, setSupported] = useState(false);
  useEffect(() => setSupported(isSpeechSupported()), []);
  const useVoice = supported && voiceEnabled;

  const current: HistoricalEvent | undefined = tourList[step];
  const total = tourList.length;
  const speechLang = current ? spokenLanguage(current, language) : 'en';
  const style = CATEGORY_STYLES[current?.category ?? 'politics'];

  // Tour driver. For each stop: focus the camera (MapController flies to the
  // state outline), speak ONLY the event title and its description, and move on
  // when BOTH the minimum time has passed AND the voice has finished. The
  // cleanup cancels timers and speech on exit, on step change and on unmount.
  useEffect(() => {
    if (!isTourActive) return;
    const store = useTimelineStore.getState();
    if (!current) {
      store.stopTour();
      return;
    }
    store.setTourEventId(current.id);
    // Paused: the camera stays on this stop, but no voice and no timers run.
    // (The cleanup of the previous run has already stopped them.) Resuming
    // replays this stop from its beginning.
    if (paused) return;

    let cancelled = false;
    let scheduled = false;
    let minElapsed = false;
    let speechDone = !useVoice;
    const timers: number[] = [];
    let cancelSpeech: () => void = () => undefined;

    const advance = () => {
      if (cancelled) return;
      if (step >= total - 1) useTimelineStore.getState().stopTour();
      else useTimelineStore.getState().setTourStep(step + 1);
    };
    const maybeAdvance = () => {
      if (cancelled || scheduled || !minElapsed || !speechDone) return;
      scheduled = true;
      timers.push(window.setTimeout(advance, useVoice ? PAUSE_AFTER_SPEECH_MS : 0));
    };

    timers.push(
      window.setTimeout(() => {
        minElapsed = true;
        maybeAdvance();
      }, MIN_STEP_MS)
    );

    if (useVoice) {
      // A soft chime marks the new stop; the voice follows as the camera flies.
      playChime();
      const plan = speechPlan(current, language);
      timers.push(
        window.setTimeout(() => {
          if (cancelled) return;
          cancelSpeech = speak(plan.parts, {
            language: plan.lang,
            voiceName: voiceNames[plan.lang],
            rate: voiceRate,
            pauses: NARRATION_PAUSES,
            onEnd: () => {
              speechDone = true;
              maybeAdvance();
            },
          });
        }, SPEAK_DELAY_MS)
      );
      timers.push(
        window.setTimeout(() => {
          speechDone = true;
          maybeAdvance();
        }, MAX_STEP_MS)
      );
    }

    return () => {
      cancelled = true;
      timers.forEach((t) => window.clearTimeout(t));
      cancelSpeech();
      stopSpeaking();
    };
  }, [isTourActive, step, current, total, paused, useVoice, language, voiceNames, voiceRate]);

  // Escape exits the tour instantly.
  useEffect(() => {
    if (!isTourActive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') useTimelineStore.getState().stopTour();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isTourActive]);

  // The tour owns the camera while it runs, so auto-play must stay off.
  useEffect(() => {
    if (isTourActive && isPlaying) useTimelineStore.getState().setIsPlaying(false);
  }, [isTourActive, isPlaying]);

  // Never leave the app in tour mode, or talking, if this component unmounts.
  useEffect(() => {
    return () => {
      useTimelineStore.getState().stopTour();
      stopSpeaking();
    };
  }, []);

  const handleStart = () => {
    setShowVoiceSettings(false);
    unlockAudio(); // inside the click, so the stop chimes are allowed
    startTour([...events]); // runs inside the click, which browsers require before speech
  };

  // Opens a random event on the map, preferring ones the child has not seen yet.
  const surprise = () => {
    const state = useTimelineStore.getState();
    const unseen = events.filter((e) => !state.explored.includes(e.id) && e.id !== state.selectedEvent?.id);
    const choices = unseen.length > 0 ? unseen : events.filter((e) => e.id !== state.selectedEvent?.id);
    const pick = choices[Math.floor(Math.random() * choices.length)] ?? events[0];
    if (!pick) return;
    state.setIsPlaying(false);
    state.setSelectedEvent(pick);
  };

  const estimateMs = useMemo(() => {
    if (!current || !useVoice) return MIN_STEP_MS;
    const words = narrationParts(current, language).join(' ').split(/\s+/).length;
    return Math.max(MIN_STEP_MS, SPEAK_DELAY_MS + (words / WORDS_PER_SECOND / voiceRate) * 1000 + PAUSE_AFTER_SPEECH_MS);
  }, [current, language, useVoice, voiceRate]);

  const iconButton =
    'flex h-11 w-11 items-center justify-center rounded-md text-ink hover:bg-paper-sunk disabled:cursor-not-allowed disabled:text-ink-faint/50 disabled:hover:bg-transparent md:h-8 md:w-8';
  const textButton =
    'flex h-11 items-center gap-1.5 rounded-md px-2.5 text-sm font-semibold text-ink hover:bg-paper-sunk disabled:cursor-not-allowed disabled:text-ink-faint/60 md:h-8';

  return (
    <>
      {isTourActive && current && <TourDetails event={current} language={speechLang} />}

      <div
        className="pointer-events-none absolute inset-x-0 z-30 flex justify-center px-3 md:px-4"
        // --dock-offset is published by the timeline bar while it is visible (0 during the tour).
        style={{ bottom: 'calc(var(--dock-offset, 0px) + 0.75rem)' }}
      >
        <AnimatePresence mode="wait">
          {isTourActive && current ? (
            <motion.section
              key="tour-panel"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              aria-label="Cinematic tour"
              className="pointer-events-auto w-full max-w-xl overflow-hidden rounded-lg border border-rule bg-paper-raised px-4 pb-3 pt-3 shadow-panel"
              // The card's top edge takes the colour of the current event's category.
              style={{ boxShadow: `inset 0 6px 0 ${style.color}, var(--shadow-panel)` }}
            >
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b border-rule pb-2">
                <p className="kicker flex w-full min-w-0 items-center gap-2 text-ink-muted sm:w-auto sm:flex-1">
                  <Film className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{tourName ?? 'Tour'}</span>
                  <span className="tnum shrink-0 text-ink-faint">
                    {step + 1} of {total}
                  </span>
                </p>
                <div className="flex w-full items-center justify-between gap-0.5 sm:w-auto sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setStep(step - 1)}
                    disabled={step === 0}
                    aria-label="Previous event"
                    className={iconButton}
                  >
                    <SkipBack className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaused(!paused)}
                    aria-pressed={paused}
                    aria-label={paused ? 'Resume tour' : 'Pause tour'}
                    className="flex h-11 items-center gap-1.5 rounded-md border border-ink px-3 text-sm font-semibold text-ink hover:bg-ink hover:text-paper-raised md:h-8"
                  >
                    {paused ? <Play className="h-3.5 w-3.5" aria-hidden="true" /> : <Pause className="h-3.5 w-3.5" aria-hidden="true" />}
                    {paused ? 'Resume' : 'Pause'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(step + 1)}
                    disabled={step >= total - 1}
                    aria-label="Next event"
                    className={iconButton}
                  >
                    <SkipForward className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setVoiceEnabled(!voiceEnabled)}
                    disabled={!supported}
                    aria-pressed={useVoice}
                    aria-label={useVoice ? 'Turn the voice off' : 'Turn the voice on'}
                    title={supported ? undefined : 'Voice is not supported in this browser'}
                    className={textButton}
                  >
                    {useVoice ? <Volume2 className="h-4 w-4" aria-hidden="true" /> : <VolumeX className="h-4 w-4" aria-hidden="true" />}
                    <span className="hidden sm:inline">{useVoice ? 'Voice on' : supported ? 'Voice off' : 'No voice'}</span>
                  </button>
                  {supported && (
                    <button
                      type="button"
                      onClick={() => setShowVoiceSettings((v) => !v)}
                      aria-expanded={showVoiceSettings}
                      aria-label="Voice settings"
                      className={iconButton}
                    >
                      <Settings className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                  <button type="button" onClick={stopTour} aria-label="Exit tour" className={textButton}>
                    <X className="h-4 w-4" aria-hidden="true" />
                    <span className="hidden sm:inline">Exit tour</span>
                  </button>
                </div>
              </div>

              {showVoiceSettings && <VoiceSettings showTest={false} />}

              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <span
                  className="flex items-center gap-1.5 rounded px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-paper-raised"
                  style={{ background: style.color }}
                >
                  <CategoryMark category={current.category} size={11} color="#fbf9f4" />
                  {style.label}
                </span>
                <span
                  className="tnum rounded px-2 py-0.5 font-serif text-lg font-semibold leading-tight"
                  style={{ background: style.soft, color: style.color }}
                >
                  {current.year}
                </span>
                {current.isMajor && <span className="text-xs font-semibold text-ink">Big event</span>}
                {paused && <span className="kicker text-warn">Paused</span>}
              </div>
              <p aria-live="polite" className="mt-1.5 font-serif text-lg font-semibold leading-snug text-ink" lang={speechLang}>
                <span className="sr-only">
                  Event {step + 1} of {total}, {style.label}, {current.year}:{' '}
                </span>
                {titleIn(current, speechLang)}
              </p>
              <p className="mt-0.5 line-clamp-3 text-sm leading-snug text-ink-muted" lang={speechLang}>
                {storyIn(current, speechLang)}
              </p>
              {useVoice && speechLang === 'hi' && speechPlan(current, language).fellBack && (
                <p className="mt-1 text-xs text-warn">
                  No Hindi voice on this device, so the story is read in English.
                </p>
              )}

              {/* How far through the current stop the tour is */}
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-paper-sunk" aria-hidden="true">
                <motion.div
                  key={`running-${step}-${useVoice}-${paused}`}
                  className="h-full rounded-full"
                  style={{ background: paused ? 'var(--color-ink-faint)' : style.color }}
                  initial={{ width: '0%' }}
                  animate={{ width: paused ? '0%' : '100%' }}
                  transition={{ duration: paused ? 0 : estimateMs / 1000, ease: 'linear' }}
                />
              </div>

              <TourJourney stops={tourList} step={step} language={speechLang} onJump={setStep} />
            </motion.section>
          ) : (
            <motion.div
              key="tour-button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="pointer-events-auto flex flex-wrap items-center justify-center gap-2"
            >
              <button
                type="button"
                onClick={surprise}
                disabled={events.length === 0}
                className="flex min-h-11 items-center gap-2 rounded-md border-2 border-ink bg-paper-raised px-4 text-sm font-semibold text-ink shadow-panel transition-colors duration-150 hover:bg-paper-sunk disabled:cursor-not-allowed disabled:border-rule-strong disabled:text-ink-faint"
              >
                <Shuffle className="h-4 w-4" aria-hidden="true" />
                Surprise me!
              </button>
              <button
                type="button"
                onClick={handleStart}
                disabled={events.length === 0}
                className="flex min-h-11 items-center gap-2 rounded-md border border-ink bg-ink px-4 text-sm font-semibold text-paper-raised shadow-panel transition-colors duration-150 hover:bg-ink/90 disabled:cursor-not-allowed disabled:border-rule-strong disabled:bg-paper-sunk disabled:text-ink-faint"
              >
                <Film className="h-4 w-4" aria-hidden="true" />
                Cinematic Tour
                <span className="tnum hidden font-normal opacity-80 sm:inline">
                  · {events.length} {events.length === 1 ? 'stop' : 'stops'}
                </span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
