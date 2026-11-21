import {
  CATEGORIES,
  REGIONS,
  MAX_SUMMARY_LENGTH,
  type Category,
  type HistoricalEvent,
  type Region,
} from '../types/event';

const isNonEmptyString = (v: unknown): v is string =>
  typeof v === 'string' && v.trim().length > 0;

const isFiniteNumber = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v);

const isCategory = (v: unknown): v is Category =>
  typeof v === 'string' && (CATEGORIES as readonly string[]).includes(v);

const isRegion = (v: unknown): v is Region =>
  typeof v === 'string' && (REGIONS as readonly string[]).includes(v);

/** Returns human-readable problems with a candidate event (empty = valid). */
export function validateEvent(candidate: unknown): string[] {
  if (typeof candidate !== 'object' || candidate === null) return ['not an object'];
  const e = candidate as Record<string, unknown>;
  const errors: string[] = [];

  if (!isNonEmptyString(e.id)) errors.push('id must be a non-empty string');
  if (!isNonEmptyString(e.title)) errors.push('title must be a non-empty string');

  if (!isFiniteNumber(e.year) || !Number.isInteger(e.year)) {
    errors.push('year must be an integer');
  } else if (e.year < 1900 || e.year > 1999) {
    errors.push('year must be between 1900 and 1999 (20th century only)');
  }

  if (!isNonEmptyString(e.dateString)) errors.push('dateString must be a non-empty string');
  if (!isFiniteNumber(e.lat) || e.lat < -90 || e.lat > 90) errors.push('lat must be between -90 and 90');
  if (!isFiniteNumber(e.lng) || e.lng < -180 || e.lng > 180) errors.push('lng must be between -180 and 180');
  if (!isNonEmptyString(e.country)) errors.push('country must be a non-empty string');
  if (!isRegion(e.region)) errors.push(`region must be one of: ${REGIONS.join(', ')}`);
  if (!isCategory(e.category)) errors.push(`category must be one of: ${CATEGORIES.join(', ')}`);
  if (typeof e.isMajor !== 'boolean') errors.push('isMajor must be a boolean');
  if (typeof e.indiaRelated !== 'boolean') errors.push('indiaRelated must be a boolean');

  if (!isNonEmptyString(e.shortSummary)) {
    errors.push('shortSummary must be a non-empty string');
  } else if (e.shortSummary.length > MAX_SUMMARY_LENGTH) {
    errors.push(`shortSummary exceeds ${MAX_SUMMARY_LENGTH} characters`);
  }

  if (typeof e.kidStory !== 'string') errors.push('kidStory must be a string');
  if (typeof e.titleHi !== 'string') errors.push('titleHi must be a string');
  if (typeof e.kidStoryHi !== 'string') errors.push('kidStoryHi must be a string');
  if (!isNonEmptyString(e.fullDescription)) errors.push('fullDescription must be a non-empty string');
  if (!isNonEmptyString(e.wikipediaTitle)) errors.push('wikipediaTitle must be a non-empty string');

  return errors;
}

/**
 * Older data files (from before the India focus was added) have no
 * `indiaRelated` field. Treat a missing flag as false instead of rejecting
 * the whole event; the page then tells the user their data is outdated.
 */
function normalize(candidate: unknown): unknown {
  if (typeof candidate === 'object' && candidate !== null && !Array.isArray(candidate)) {
    const e = candidate as Record<string, unknown>;
    const fixed: Record<string, unknown> = { ...e };
    if (fixed.indiaRelated === undefined) fixed.indiaRelated = false;
    if (fixed.kidStory === undefined) fixed.kidStory = '';
    if (fixed.titleHi === undefined) fixed.titleHi = '';
    if (fixed.kidStoryHi === undefined) fixed.kidStoryHi = '';
    return fixed;
  }
  return candidate;
}

/** Validates a raw list, keeping only well-formed, unique events sorted by year. */
export function sanitize(data: unknown, label: string): HistoricalEvent[] {
  if (!Array.isArray(data)) throw new Error(`${label}: expected an array of events`);

  const valid: HistoricalEvent[] = [];
  const seen = new Set<string>();

  data.forEach((raw: unknown, index: number) => {
    const candidate = normalize(raw);
    const errors = validateEvent(candidate);
    if (errors.length > 0) {
      console.error(`[getEvents] ${label}: skipping invalid event #${index}: ${errors.join('; ')}`);
      return;
    }
    const event = candidate as HistoricalEvent;
    if (seen.has(event.id)) {
      console.error(`[getEvents] ${label}: skipping duplicate id "${event.id}"`);
      return;
    }
    seen.add(event.id);
    valid.push(event);
  });

  if (data.length > 0 && valid.length === 0) {
    throw new Error(`${label}: all ${data.length} events failed validation (see console)`);
  }
  return valid.sort((a, b) => a.year - b.year);
}

async function fetchJson(url: string, signal?: AbortSignal): Promise<unknown> {
  const response = await fetch(url, { signal });
  if (!response.ok) {
    let detail = '';
    try {
      const body = (await response.json()) as { error?: string; detail?: string };
      detail = [body.error, body.detail].filter(Boolean).join(': ');
    } catch {
      // response had no JSON body
    }
    throw new Error(`HTTP ${response.status}${detail ? ` (${detail})` : ''} from ${url}`);
  }
  return response.json();
}

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

export interface LoadResult {
  events: HistoricalEvent[];
  /** Human-readable reasons why a data source failed (empty on success) */
  problems: string[];
  source: 'database' | 'static' | 'none';
}

/**
 * Loads every 20th-century event.
 * Primary source: the SQLite database, through GET /api/events.
 * Fallback: the static copy in /data/events.json (generated by the same seed
 * script). Never throws; `problems` explains any failure.
 */
export async function loadEvents(signal?: AbortSignal): Promise<LoadResult> {
  const problems: string[] = [];

  try {
    const body = (await fetchJson('/api/events', signal)) as { events?: unknown };
    const events = sanitize(body.events, 'Database API');
    if (events.length > 0) return { events, problems, source: 'database' };
    problems.push('Database API: the events table is empty');
  } catch (error) {
    if (signal?.aborted) return { events: [], problems, source: 'none' };
    problems.push(`Database API: ${messageOf(error)}`);
  }

  try {
    const events = sanitize(await fetchJson('/data/events.json', signal), 'Static fallback');
    if (events.length > 0) return { events, problems, source: 'static' };
    problems.push('Static fallback: /data/events.json is empty');
  } catch (error) {
    if (signal?.aborted) return { events: [], problems, source: 'none' };
    problems.push(`Static fallback: ${messageOf(error)}`);
  }

  console.error('[getEvents] No data source worked:', problems);
  return { events: [], problems, source: 'none' };
}

/** Convenience wrapper that returns only the events. */
export async function getEvents(signal?: AbortSignal): Promise<HistoricalEvent[]> {
  return (await loadEvents(signal)).events;
}
