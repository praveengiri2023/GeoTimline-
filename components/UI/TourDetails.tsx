'use client';

import { motion } from 'framer-motion';
import CategoryMark from '@/components/UI/CategoryMark';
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
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      aria-label="Event photo and documentation"
      style={{ top: 'calc(var(--topbar-offset, 7rem) + 0.75rem)' }}
      className="pointer-events-auto absolute bottom-[17rem] right-3 z-30 hidden w-[min(22rem,38vw)] flex-col overflow-hidden rounded-lg border border-rule bg-paper-raised shadow-panel md:flex xl:bottom-4"
    >
      {/* Coloured header: the category of this stop at a glance */}
      <div className="flex items-center justify-between gap-2 px-5 py-2.5 text-paper-raised" style={{ background: style.color }}>
        <span className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider">
          <CategoryMark category={event.category} size={14} color="#fbf9f4" />
          {style.label}
        </span>
        <span className="tnum font-serif text-2xl font-semibold leading-none">{event.year}</span>
      </div>
      <div className="space-y-4 overflow-y-auto p-5">
        <p className="kicker text-ink-muted">{event.region}</p>

        <div>
          <h2 className="font-serif text-2xl font-semibold leading-tight text-ink" lang={language}>
            {titleIn(event, language)}
          </h2>
          {language === 'hi' && <p className="mt-0.5 font-serif text-base italic text-ink-muted">{event.title}</p>}
        </div>

        <EventPhoto event={event} />

        <p
          className="rounded-md border-l-4 p-3 font-serif text-[17px] leading-relaxed text-ink"
          style={{ background: style.soft, borderColor: style.color }}
          lang={language}
        >
          {storyIn(event, language)}
        </p>

        <dl className="divide-y divide-rule border-y border-rule text-sm">
          <div className="flex gap-3 py-1.5">
            <dt className="kicker w-14 shrink-0 pt-0.5 text-ink-faint">Date</dt>
            <dd className="text-ink">{event.dateString}</dd>
          </div>
          <div className="flex gap-3 py-1.5">
            <dt className="kicker w-14 shrink-0 pt-0.5 text-ink-faint">Place</dt>
            <dd className="text-ink">{event.country}</dd>
          </div>
        </dl>

        <div>
          <h3 className="kicker text-ink-faint">About this event</h3>
          <p className="mt-1 text-sm leading-6 text-ink">{event.fullDescription}</p>
        </div>
      </div>
    </motion.aside>
  );
}
