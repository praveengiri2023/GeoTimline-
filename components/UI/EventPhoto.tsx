'use client';

import { useState } from 'react';
import { ExternalLink, ImageOff } from 'lucide-react';
import { CATEGORY_STYLES } from '@/lib/categoryStyles';
import { sharperThumbnail, useWikiSummary, wikiPageUrl, type WikiState } from '@/lib/wikipedia';
import type { HistoricalEvent } from '@/types/event';

/**
 * Event photo from Wikipedia, with a loading skeleton and a styled
 * placeholder if there is no image or the request fails.
 */
function EventImage({ event, wiki }: { event: HistoricalEvent; wiki: WikiState }) {
  const [stage, setStage] = useState<'sharp' | 'thumb' | 'failed'>('sharp');
  const { Icon } = CATEGORY_STYLES[event.category];
  const thumb = wiki.status === 'ready' ? wiki.summary?.imageUrl ?? null : null;

  if (wiki.status === 'loading') {
    return (
      <div
        aria-hidden="true"
        className="aspect-[16/10] w-full animate-pulse rounded-xl border border-slate-700/60 bg-slate-800/60"
      />
    );
  }

  if (!thumb || stage === 'failed') {
    return (
      <div
        role="img"
        aria-label={`No image available for ${event.title}`}
        className="relative flex aspect-[16/10] w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border border-slate-700/60 bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 shadow-lg shadow-black/40"
      >
        <Icon className="h-10 w-10 text-slate-600" aria-hidden="true" />
        <span className="flex items-center gap-1.5 text-xs text-slate-500">
          <ImageOff className="h-3.5 w-3.5" aria-hidden="true" />
          Image unavailable
        </span>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={stage === 'sharp' ? sharperThumbnail(thumb) : thumb}
      alt={event.title}
      referrerPolicy="no-referrer"
      onError={() => setStage(stage === 'sharp' ? 'thumb' : 'failed')}
      className="aspect-[16/10] w-full rounded-xl border border-slate-700/60 object-cover shadow-lg shadow-black/40"
    />
  );
}

/** Photo plus Wikipedia link. Key it by event id so its state resets per event. */
export default function EventPhoto({ event }: { event: HistoricalEvent }) {
  const wiki = useWikiSummary(event.wikipediaTitle);
  const pageUrl =
    wiki.status === 'ready' && wiki.summary ? wiki.summary.pageUrl : wikiPageUrl(event.wikipediaTitle);

  return (
    <div className="space-y-2">
      <EventImage event={event} wiki={wiki} />
      <a
        href={pageUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-300 transition-colors hover:text-cyan-100"
      >
        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        Photo and more on Wikipedia
      </a>
    </div>
  );
}
