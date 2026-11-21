import { NextResponse, type NextRequest } from 'next/server';
import { queryEvents } from '@/lib/db';
import { parseEventParams } from '@/lib/eventParams';

export const runtime = 'nodejs';

/** JSON response with the API's own safety headers (the page headers come from next.config.mjs). */
function json(body: unknown, status: number, extra: Record<string, string> = {}) {
  return NextResponse.json(body, {
    status,
    headers: { 'X-Content-Type-Options': 'nosniff', ...extra },
  });
}

/**
 * GET /api/events
 * Optional query parameters (validated in lib/eventParams.ts):
 *   year, from, to, region, category, india, importance, q
 * Responds { count, events } or { error } with HTTP 400 / 500.
 */
export async function GET(request: NextRequest) {
  const parsed = parseEventParams(request.nextUrl.searchParams);
  if (!parsed.ok) return json({ error: parsed.error }, 400);

  try {
    const events = await queryEvents(parsed.filters);
    return json(
      { count: events.length, events },
      200,
      { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' }
    );
  } catch (error) {
    console.error('[api/events] database error:', error);
    // Internal error text is shown only when explicitly enabled for debugging.
    const detail =
      process.env.GEOTIMELINE_DEBUG === '1' && error instanceof Error
        ? error.message.slice(0, 300)
        : undefined;
    return json({ error: 'Database unavailable', detail }, 500);
  }
}
