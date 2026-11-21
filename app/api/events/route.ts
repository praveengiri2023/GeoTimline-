import { NextResponse, type NextRequest } from 'next/server';
import { queryEvents, type EventFilters } from '@/lib/db';
import { CATEGORIES, REGIONS, type Category, type Region } from '@/types/event';

export const runtime = 'nodejs';

/**
 * GET /api/events
 * Optional query parameters:
 *   year      integer 1900-1999, returns events up to and including that year
 *   from, to  integer 1900-1999, returns events inside that year range (from <= to)
 *   region    one of Europe | Asia | Americas | Africa | Oceania | Middle East
 *   category  one of war | science | politics | culture
 *   india     1 or true, returns only India-related events
 *   importance major | minor | all, filters big or smaller events
 *   q         text search over title, country and summary
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const filters: EventFilters = {};

  const yearParam = params.get('year');
  if (yearParam !== null) {
    const year = Number(yearParam);
    if (!Number.isInteger(year) || year < 1900 || year > 1999) {
      return NextResponse.json(
        { error: 'year must be an integer between 1900 and 1999' },
        { status: 400 }
      );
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
      return NextResponse.json(
        { error: 'from and to must be integers between 1900 and 1999, with from <= to' },
        { status: 400 }
      );
    }
    filters.minYear = from;
    filters.maxYear = to;
  }

  const region = params.get('region');
  if (region !== null && region !== 'All') {
    if (!(REGIONS as readonly string[]).includes(region)) {
      return NextResponse.json({ error: `region must be one of: ${REGIONS.join(', ')}` }, { status: 400 });
    }
    filters.region = region as Region;
  }

  const category = params.get('category');
  if (category !== null && category !== 'All') {
    if (!(CATEGORIES as readonly string[]).includes(category)) {
      return NextResponse.json({ error: `category must be one of: ${CATEGORIES.join(', ')}` }, { status: 400 });
    }
    filters.category = category as Category;
  }

  const india = params.get('india');
  if (india === '1' || india === 'true') filters.indiaOnly = true;

  const importance = params.get('importance');
  if (importance === 'major' || importance === 'minor') filters.importance = importance;
  else if (importance !== null && importance !== 'all') {
    return NextResponse.json({ error: 'importance must be major, minor or all' }, { status: 400 });
  }

  const q = params.get('q');
  if (q !== null) filters.search = q.slice(0, 100);

  try {
    const events = await queryEvents(filters);
    return NextResponse.json(
      { count: events.length, events },
      { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } }
    );
  } catch (error) {
    console.error('[api/events] database error:', error);
    const detail =
      process.env.NODE_ENV !== 'production' && error instanceof Error
        ? error.message.slice(0, 300)
        : undefined;
    return NextResponse.json({ error: 'Database unavailable', detail }, { status: 500 });
  }
}
