import type { HistoricalEvent } from '../types/event';

/**
 * A one-question quiz for an event: "When did it happen?" or "Where did it happen?".
 * The question and the order of the answers depend only on the event id, so they
 * stay the same while the visitor reads, and wrong answers come from other events.
 */
export interface QuizQuestion {
  kind: 'year' | 'place';
  choices: string[];
  answer: string;
}

/** Small deterministic hash (FNV-1a) so every event always gets the same quiz. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Deterministic pseudo-random numbers from a seed (mulberry32). */
function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function pick<T>(items: T[], count: number, random: () => number): T[] {
  return shuffle(items, random).slice(0, count);
}

function yearChoices(event: HistoricalEvent, pool: HistoricalEvent[], random: () => number): string[] {
  // Years far enough apart that the answer is a real choice, not a guess between neighbours.
  const others = [...new Set(pool.map((e) => e.year))].filter((y) => Math.abs(y - event.year) >= 3);
  const wrong = pick(others, 2, random);
  for (const offset of [6, -6, 13, -13, 21, -21]) {
    if (wrong.length >= 2) break;
    const y = event.year + offset;
    if (y >= 1900 && y <= 1999 && !wrong.includes(y)) wrong.push(y);
  }
  return [event.year, ...wrong.slice(0, 2)].map(String);
}

function placeChoices(event: HistoricalEvent, pool: HistoricalEvent[], random: () => number): string[] | null {
  const answer = event.country;
  const others = [...new Set(pool.map((e) => e.country))].filter(
    (c) => c !== answer && !c.includes(answer) && !answer.includes(c)
  );
  if (others.length < 2) return null;
  return [answer, ...pick(others, 2, random)];
}

export function makeQuiz(event: HistoricalEvent, pool: HistoricalEvent[]): QuizQuestion {
  const seed = hash(event.id);
  const random = rng(seed);
  const wantPlace = seed % 2 === 1;
  const places = wantPlace ? placeChoices(event, pool, random) : null;
  if (places) return { kind: 'place', choices: shuffle(places, random), answer: event.country };
  return { kind: 'year', choices: shuffle(yearChoices(event, pool, random), random), answer: String(event.year) };
}
