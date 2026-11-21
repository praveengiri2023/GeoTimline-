import { CATEGORIES, REGIONS, type Category, type Region } from '../types/event';
import type { EventFilters } from './db';

export type ParseResult = { ok: true; filters: EventFilters } | { ok: false; error: string };

/**
 * Validates the query string of GET /api/events.
 *   year      integer 1900-1999, returns events up to and including that year
 *   from, to  integer 1900-1999, returns events inside that year range (from <= to)
 *   region    one of Europe | Asia | Americas | Africa | Oceania | Middle East
 *   category  one of war | science | politics | culture
 *   india     1 or true, returns only India-related events
 *   importance major | minor | all, filters big or smaller events
 *   q         text search over title, country and summary
 */
export function parseEventParams(params: URLSearchParams): ParseResult {
  const filters: EventFilters = {};

  const yearParam = params.get('year');
  if (yearParam !== null) {
    const year = Number(yearParam);
    if (!Number.isInteger(year) || year < 1900 || year > 1999) {
      return { ok: false, error: 'year must be an integer between 1900 and 1999' };
    }
    filters.maxYear = year;
  }

  const fromParam = params.get('from');
  const toParam = params.get('to');
  if (fromParam !== null || toParam !== null) {
    const from = fromParam === null ? 1900 : Number(fromParam);
    const to = toParam === null ? 1999 : Number(toParam);
    const valid = (n: number) => Number.isInteger(n) && n >= 1900 && n <= 1999;
    if (!valid(from) || !valid(to) || from > to) {
      return { ok: false, error: 'from and to must be integers between 1900 and 1999, with from <= to' };
    }
    filters.minYear = from;
    filters.maxYear = to;
  }

  const region = params.get('region');
  if (region !== null && region !== 'All') {
    if (!(REGIONS as readonly string[]).includes(region)) {
      return { ok: false, error: `region must be one of: ${REGIONS.join(', ')}` };
    }
    filters.region = region as Region;
  }

  const category = params.get('category');
  if (category !== null && category !== 'All') {
    if (!(CATEGORIES as readonly string[]).includes(category)) {
      return { ok: false, error: `category must be one of: ${CATEGORIES.join(', ')}` };
    }
    filters.category = category as Category;
  }

  const india = params.get('india');
  if (india === '1' || india === 'true') filters.indiaOnly = true;

  const importance = params.get('importance');
  if (importance === 'major' || importance === 'minor') filters.importance = importance;
  else if (importance !== null && importance !== 'all') {
    return { ok: false, error: 'importance must be major, minor or all' };
  }

  const q = params.get('q');
  if (q !== null) filters.search = q.slice(0, 100);

  return { ok: true, filters };
}
