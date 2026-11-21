/**
 * Custom tours: a name plus an ordered list of event ids, created by the
 * visitor and kept in this browser (localStorage). No account is needed, so
 * tours stay on the device and browser where they were made.
 */

export interface CustomTour {
  id: string;
  name: string;
  /** Event ids in the order they are visited */
  eventIds: string[];
  createdAt: number;
  updatedAt: number;
}

const STORAGE_KEY = 'geotimeline.tours.v1';
export const MAX_TOURS = 50;
export const MAX_STOPS = 60;
export const MAX_NAME_LENGTH = 40;
export const MIN_STOPS = 2;

export function newTourId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `tour-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Reads saved tours, ignoring anything that does not look like a valid tour. */
export function loadCustomTours(): CustomTour[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    const tours: CustomTour[] = [];
    for (const item of data) {
      if (typeof item !== 'object' || item === null) continue;
      const t = item as Record<string, unknown>;
      if (typeof t.id !== 'string' || typeof t.name !== 'string' || !Array.isArray(t.eventIds)) continue;
      const eventIds = [...new Set(t.eventIds.filter((id): id is string => typeof id === 'string'))].slice(0, MAX_STOPS);
      if (eventIds.length === 0 || t.name.trim() === '') continue;
      tours.push({
        id: t.id,
        name: t.name.trim().slice(0, MAX_NAME_LENGTH),
        eventIds,
        createdAt: typeof t.createdAt === 'number' ? t.createdAt : Date.now(),
        updatedAt: typeof t.updatedAt === 'number' ? t.updatedAt : Date.now(),
      });
    }
    return tours.slice(0, MAX_TOURS);
  } catch {
    return [];
  }
}

export function saveCustomTours(tours: CustomTour[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tours));
  } catch {
    // storage disabled or full: tours then only live until the page is closed
  }
}
