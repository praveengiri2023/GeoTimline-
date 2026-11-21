'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useTimelineStore } from '@/store/useTimelineStore';

const STEPS: ReadonlyArray<{ title: string; text: string }> = [
  { title: 'Pick the years', text: 'Drag the two handles on the timeline at the bottom to choose which years to explore.' },
  { title: 'Tap a marker', text: 'Tap any shape on the map, or press Surprise me!, to hear a story and see where it happened.' },
  { title: 'Win stars', text: 'Answer the quick quiz under each story. Get it right on the first try to earn a star.' },
  { title: 'Take the tour', text: "Press Cinematic Tour for a spoken trip through India's history." },
];

/** Short first-visit guide for young explorers. */
export default function WelcomeCard() {
  const showWelcome = useTimelineStore((s) => s.showWelcome);
  const dismissWelcome = useTimelineStore((s) => s.dismissWelcome);

  return (
    <AnimatePresence>
      {showWelcome && (
        <motion.div
          key="welcome"
          role="dialog"
          aria-label="Welcome to GeoTimeline"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="absolute left-1/2 top-1/2 z-40 max-h-[90dvh] w-[min(30rem,92vw)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-lg border border-rule bg-paper-raised p-6 shadow-[0_12px_48px_rgb(28_25_21/0.18)] md:p-8"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="GeoTimeline" className="mx-auto h-16 w-auto" />
          <p className="kicker mt-5 text-ink-faint">India and the world, 1900 to 1999</p>
          <h2 className="mt-1 font-serif text-3xl font-semibold leading-tight text-ink">Welcome, time traveller</h2>
          <ol className="mt-5 divide-y divide-rule border-y border-rule">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex items-baseline gap-4 py-3">
                <span className="tnum w-5 shrink-0 font-serif text-2xl text-accent" aria-hidden="true">
                  {i + 1}
                </span>
                <span>
                  <span className="block font-semibold text-ink">{s.title}</span>
                  <span className="mt-0.5 block text-sm leading-6 text-ink-muted">{s.text}</span>
                </span>
              </li>
            ))}
          </ol>
          <button
            type="button"
            onClick={dismissWelcome}
            autoFocus
            className="mt-6 min-h-12 w-full rounded-md border border-ink bg-ink px-6 text-base font-semibold text-paper-raised transition-colors duration-150 hover:bg-ink/90"
          >
            {"Let's explore"}
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
