/**
 * Checks for URLs that come from a third party (the Wikipedia REST API)
 * before they are used as an <img src> or an <a href>.
 */

/**
 * Wikipedia's REST API returns thumbnails on thumb.wikimedia.org (current) or
 * upload.wikimedia.org (older responses and originals). Keep in sync with the
 * img-src list in next.config.mjs.
 */
const WIKIMEDIA_IMAGE_HOSTS = new Set(['thumb.wikimedia.org', 'upload.wikimedia.org']);
const WIKIPEDIA_ARTICLE_PREFIX = 'https://en.wikipedia.org/';

const parse = (value: unknown): URL | null => {
  if (typeof value !== 'string' || value.length === 0 || value.length > 2048) return null;
  try {
    return new URL(value);
  } catch {
    return null;
  }
};

/** Returns the URL if it is an https image on a Wikimedia image host, otherwise null. */
export function safeWikimediaImageUrl(value: unknown): string | null {
  const url = parse(value);
  if (!url || url.protocol !== 'https:' || !WIKIMEDIA_IMAGE_HOSTS.has(url.hostname)) return null;
  if (url.username || url.password || url.port) return null;
  return url.href;
}

/** Returns the URL if it is an https English Wikipedia page, otherwise null. */
export function safeWikipediaPageUrl(value: unknown): string | null {
  const url = parse(value);
  if (!url || url.protocol !== 'https:' || url.hostname !== 'en.wikipedia.org') return null;
  if (url.username || url.password || url.port) return null;
  return url.href.startsWith(WIKIPEDIA_ARTICLE_PREFIX) ? url.href : null;
}
