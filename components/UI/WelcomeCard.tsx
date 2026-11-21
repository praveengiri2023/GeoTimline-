'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useTimelineStore } from '@/store/useTimelineStore';

const STEPS: ReadonlyArray<{ emoji: string; title: string; text: string }> = [
  { emoji: '🕰️', title: 'Pick the years', text: 'Drag the two round handles at the bottom to choose which years to explore.' },
  { emoji: '👆', title: 'Tap a bubble', text: 'Tap any picture bubble on the map to hear its story and see the state light up.' },
  { emoji: '🎬', title: 'Take the tour', text: 'Press Cinematic Tour for a talking trip through India\'s history.' },
];

/** Friendly first-visit guide for young explorers. */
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
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ type: 'spring', stiffness: 260, damping: 24 }}
          className="absolute left-1/2 top-1/2 z-40 w-[min(30rem,92vw)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-slate-600/60 bg-slate-900 p-6 shadow-2xl shadow-black/50"
        >
          <div className="mb-3 flex justify-center">
            <span className="rounded-xl bg-white px-3 py-1.5 shadow-md">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="GeoTimeline" className="h-20 w-auto" />
            </span>
          </div>
          <h2 className="text-2xl font-extrabold text-white">
            Welcome, time traveller! <span aria-hidden="true">🚀</span>
          </h2>
          <p className="mt-1 text-sm text-slate-300">Explore what happened in India and the world, 1900 to 1999.</p>
          <ol className="mt-4 space-y-3">
            {STEPS.map((s) => (
              <li key={s.title} className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-2xl" aria-hidden="true">
                  {s.emoji}
                </span>
                <span>
                  <span className="block text-base font-bold text-white">{s.title}</span>
                  <span className="block text-sm text-slate-300">{s.text}</span>
                </span>
              </li>
            ))}
          </ol>
          <button
            type="button"
            onClick={dismissWelcome}
            autoFocus
            className="mt-5 w-full rounded-full bg-cyan-400 px-6 py-3 text-lg font-bold text-slate-900 transition-colors hover:bg-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200 active:bg-cyan-500"
          >
            {"Let's explore!"}
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
