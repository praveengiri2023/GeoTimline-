/**
 * The young explorer's progress: which events they have opened, and which
 * quizzes they answered correctly (one star each). Kept in this browser only.
 */

export interface Progress {
  explored: string[];
  stars: string[];
}

const STORAGE_KEY = 'geotimeline.progress.v1';
const MAX_IDS = 1000;

const ids = (value: unknown): string[] =>
  Array.isArray(value)
    ? [...new Set(value.filter((v): v is string => typeof v === 'string' && v.length > 0 && v.length <= 100))].slice(0, MAX_IDS)
    : [];

/** Reads saved progress, ignoring anything that does not look valid. */
export function parseProgress(raw: string | null): Progress {
  if (!raw) return { explored: [], stars: [] };
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data !== 'object' || data === null) return { explored: [], stars: [] };
    const p = data as Record<string, unknown>;
    return { explored: ids(p.explored), stars: ids(p.stars) };
  } catch {
    return { explored: [], stars: [] };
  }
}

export function loadProgress(): Progress {
  if (typeof window === 'undefined') return { explored: [], stars: [] };
  try {
    return parseProgress(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return { explored: [], stars: [] };
  }
}

export function saveProgress(progress: Progress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // storage disabled or full: progress then only lasts until the page is closed
  }
}
