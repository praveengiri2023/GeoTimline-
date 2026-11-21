import { useEffect, useState } from 'react';
import { safeWikimediaImageUrl, safeWikipediaPageUrl } from './safeUrls';

export interface WikiSummary {
  imageUrl: string | null;
  pageUrl: string;
}

/** In-memory cache so reopening an event never refetches. */
const wikiCache = new Map<string, WikiSummary | null>();

export const wikiPageUrl = (title: string): string =>
  `https://en.wikipedia.org/wiki/${encodeURIComponent(title)}`;

/**
 * Loads a photo and article link for an event from the free Wikipedia REST
 * API (no API key). Resolves to null if the request fails.
 */
async function fetchWikiSummary(title: string, signal: AbortSignal): Promise<WikiSummary | null> {
  const response = await fetch(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
    { signal, headers: { Accept: 'application/json' } }
  );
  if (!response.ok) return null;
  const data = (await response.json()) as {
    thumbnail?: { source?: string };
    content_urls?: { desktop?: { page?: string } };
  };
  // Third-party values: accept only https Wikimedia images and en.wikipedia.org pages.
  return {
    imageUrl: safeWikimediaImageUrl(data.thumbnail?.source),
    pageUrl: safeWikipediaPageUrl(data.content_urls?.desktop?.page) ?? wikiPageUrl(title),
  };
}

export type WikiState = { status: 'loading' } | { status: 'ready'; summary: WikiSummary | null };

export function useWikiSummary(title: string): WikiState {
  const [state, setState] = useState<WikiState>(() =>
    wikiCache.has(title)
      ? { status: 'ready', summary: wikiCache.get(title) ?? null }
      : { status: 'loading' }
  );

  useEffect(() => {
    if (wikiCache.has(title)) {
      setState({ status: 'ready', summary: wikiCache.get(title) ?? null });
      return;
    }
    const controller = new AbortController();
    setState({ status: 'loading' });
    fetchWikiSummary(title, controller.signal)
      .then((summary) => {
        wikiCache.set(title, summary);
        setState({ status: 'ready', summary });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: 'ready', summary: null });
      });
    return () => controller.abort();
  }, [title]);

  return state;
}

/** Wikipedia thumbnails are small; ask for a sharper size, with the original as fallback. */
export const sharperThumbnail = (url: string): string => url.replace(/\/(\d+)px-/, '/500px-');
