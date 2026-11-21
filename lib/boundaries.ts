import type { Geometry } from 'geojson';

/** One state, province or district outline (present-day, simplified). */
export interface RegionBoundary {
  name: string;
  country: string;
  /** [west, south, east, north] */
  bounds: [number, number, number, number];
  geometry: Geometry;
}

export interface BoundaryData {
  source: string;
  regions: Record<string, RegionBoundary>;
  /** event id -> region id */
  events: Record<string, string>;
}

export interface EventBoundary extends RegionBoundary {
  id: string;
}

/**
 * Loads the outlines used to highlight where an event happened.
 * Resolves to null on failure: the map then simply shows the marker.
 */
export async function loadBoundaries(signal?: AbortSignal): Promise<BoundaryData | null> {
  try {
    const response = await fetch('/data/boundaries.json', { signal });
    if (!response.ok) return null;
    const data = (await response.json()) as BoundaryData;
    return data && data.regions && data.events ? data : null;
  } catch {
    return null;
  }
}

export function boundaryForEvent(
  data: BoundaryData | null,
  eventId: string | null
): EventBoundary | null {
  if (!data || !eventId) return null;
  const id = data.events[eventId];
  const region = id ? data.regions[id] : undefined;
  return id && region ? { id, ...region } : null;
}
