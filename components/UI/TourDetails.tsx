'use client';

import { motion } from 'framer-motion';
import { Calendar, MapPin } from 'lucide-react';
import EventPhoto from '@/components/UI/EventPhoto';
import { CATEGORY_STYLES } from '@/lib/categoryStyles';
import { storyIn, titleIn } from '@/lib/narration';
import type { Lang } from '@/lib/speech';
import type { HistoricalEvent } from '@/types/event';

/**
 * Right-hand corner panel shown during the tour: the event's photo and its
 * documentation (story, facts and the full description).
 * Hidden on phones, where the tour panel already shows the story.
 */
export default function TourDetails({ event, language }: { event: HistoricalEvent; language: Lang }) {
  const style = CATEGORY_STYLES[event.category];

  return (
    <motion.aside
      key={event.id}
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3 }}
      aria-label="Event photo and documentation"
      style={{ top: 'calc(var(--topbar-offset, 7rem) + 0.75rem)' }}
      className="pointer-events-auto absolute bottom-[15rem] right-3 z-30 hidden w-[min(22rem,38vw)] flex-col overflow-hidden rounded-3xl border border-cyan-400/40 bg-slate-900/92 shadow-[0_0_32px_rgba(34,211,238,0.2)] backdrop-blur-md md:flex xl:bottom-4"
    >
      <div className="space-y-3 overflow-y-auto p-4">
        <EventPhoto event={event} />

        <div>
          <h2 className="text-xl font-extrabold leading-tight text-white">{titleIn(event, language)}</h2>
          {language === 'hi' && <p className="text-sm font-semibold text-slate-300">{event.title}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs font-bold">
            <span className={`flex items-center gap-1 rounded-full border px-2.5 py-1 ${style.badge}`}>
              <span aria-hidden="true">{style.emoji}</span>
              {style.label}
            </span>
            <span className="rounded-full border border-slate-500/60 bg-slate-800/70 px-2.5 py-1 tabular-nums text-slate-100">
              {event.year}
            </span>
            <span className="rounded-full border border-slate-500/60 bg-slate-800/70 px-2.5 py-1 text-slate-200">
              {event.region}
            </span>
          </div>
        </div>

        <p className="rounded-2xl border border-amber-300/40 bg-amber-500/10 p-3 text-sm font-semibold leading-relaxed text-white">
          {storyIn(event, language)}
        </p>

        <dl className="space-y-1.5 text-sm text-slate-200">
          <div className="flex items-center gap-2">
            <dt className="sr-only">Date</dt>
            <Calendar className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <dd className="font-semibold">{event.dateString}</dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="sr-only">Place</dt>
            <MapPin className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <dd>{event.country}</dd>
          </div>
        </dl>

        <div>
          <h3 className="text-xs font-extrabold uppercase tracking-widest text-cyan-300">About this event</h3>
          <p className="mt-1 text-sm leading-6 text-slate-300">{event.fullDescription}</p>
        </div>
      </div>
    </motion.aside>
  );
}
