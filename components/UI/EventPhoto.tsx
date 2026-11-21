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
        className="aspect-[16/10] w-full rounded-md bg-paper-sunk"
      />
    );
  }

  if (!thumb || stage === 'failed') {
    return (
      <div
        role="img"
        aria-label={`No image available for ${event.title}`}
        className="relative flex aspect-[16/10] w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-md border border-rule bg-paper-sunk"
      >
        <Icon className="h-8 w-8 text-ink-faint" strokeWidth={1.5} aria-hidden="true" />
        <span className="flex items-center gap-1.5 text-xs text-ink-muted">
          <ImageOff className="h-3.5 w-3.5" aria-hidden="true" />
          No photo available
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
      className="aspect-[16/10] w-full rounded-md bg-paper-sunk object-cover"
    />
  );
}

/** Photo with caption, credit and Wikipedia link. Key it by event id so its state resets per event. */
export default function EventPhoto({ event }: { event: HistoricalEvent }) {
  const wiki = useWikiSummary(event.wikipediaTitle);
  const pageUrl =
    wiki.status === 'ready' && wiki.summary ? wiki.summary.pageUrl : wikiPageUrl(event.wikipediaTitle);

  return (
    <figure className="m-0">
      <EventImage event={event} wiki={wiki} />
      <figcaption className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs text-ink-muted">
        <span className="font-serif text-[13px] italic">{event.title}</span>
        <span>
          Photo: Wikipedia ·{' '}
          <a
            href={pageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-ink underline decoration-rule-strong underline-offset-2 hover:decoration-ink"
          >
            Read the article
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </span>
      </figcaption>
    </figure>
  );
}
