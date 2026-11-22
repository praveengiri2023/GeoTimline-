import type { HistoricalEvent } from '../types/event';
import type { BankQuestion } from './quizBank';
import { CATEGORIES } from '../types/event';

/**
 * A short quiz for an event, built from the event data, in English or Hindi:
 *   what   - which sentence describes what happened
 *   year   - in which year it happened
 *   place  - where it happened
 *   first  - which of two events happened first
 *   kind   - what kind of event it was (war, science, politics, culture)
 * The questions and the order of the answers depend only on the event id and
 * the language, so they stay the same while the child reads.
 */
export type QuizKind = 'fact' | 'what' | 'year' | 'place' | 'first' | 'kind';
export type QuizLang = 'en' | 'hi';

export interface QuizQuestion {
  kind: QuizKind;
  prompt: string;
  choices: string[];
  answer: string;
  /** "Did you know?" shown after the right answer (hand-written questions) */
  why?: string;
}

const PROMPTS: Record<QuizLang, Record<Exclude<QuizKind, 'fact'>, string>> = {
  en: {
    what: 'What happened?',
    year: 'In which year did this happen?',
    place: 'Where did this happen?',
    first: 'Which of these happened first?',
    kind: 'What kind of event was this?',
  },
  hi: {
    what: 'क्या हुआ था?',
    year: 'यह किस साल में हुआ?',
    place: 'यह कहाँ हुआ?',
    first: 'इनमें से पहले क्या हुआ?',
    kind: 'यह किस तरह की घटना थी?',
  },
};

const KIND_LABELS: Record<QuizLang, Record<string, string>> = {
  en: { war: 'A war or battle', science: 'Science or discovery', politics: 'Politics and freedom', culture: 'Culture, art or sport' },
  hi: { war: 'युद्ध या लड़ाई', science: 'विज्ञान या खोज', politics: 'राजनीति और आज़ादी', culture: 'संस्कृति, कला या खेल' },
};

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

const pick = <T>(items: T[], count: number, random: () => number): T[] => shuffle(items, random).slice(0, count);

const titleOf = (e: HistoricalEvent, lang: QuizLang): string =>
  lang === 'hi' && e.titleHi.trim() !== '' ? e.titleHi : e.title;

/** One short sentence saying what happened, in the chosen language. */
export function summaryOf(e: HistoricalEvent, lang: QuizLang): string {
  if (lang === 'hi' && e.kidStoryHi.trim() !== '') {
    const first = e.kidStoryHi.match(/[^।!?]+[।!?]/)?.[0] ?? e.kidStoryHi;
    return first.trim();
  }
  return e.shortSummary;
}

function whatQuestion(event: HistoricalEvent, pool: HistoricalEvent[], lang: QuizLang, random: () => number): QuizQuestion | null {
  // Wrong answers come from clearly different events: another year, ideally another subject.
  const answer = summaryOf(event, lang);
  const others = pool.filter((e) => e.id !== event.id && Math.abs(e.year - event.year) >= 2 && summaryOf(e, lang) !== answer);
  const preferred = others.filter((e) => e.category !== event.category);
  const source = preferred.length >= 2 ? preferred : others;
  if (source.length < 2) return null;
  const wrong = pick(source, 2, random).map((e) => summaryOf(e, lang));
  return { kind: 'what', prompt: PROMPTS[lang].what, choices: shuffle([answer, ...wrong], random), answer };
}

function yearQuestion(event: HistoricalEvent, pool: HistoricalEvent[], lang: QuizLang, random: () => number): QuizQuestion {
  // Years far enough apart that the answer is a real choice, not a guess between neighbours.
  const others = [...new Set(pool.map((e) => e.year))].filter((y) => Math.abs(y - event.year) >= 3);
  const wrong = pick(others, 2, random);
  for (const offset of [6, -6, 13, -13, 21, -21]) {
    if (wrong.length >= 2) break;
    const y = event.year + offset;
    if (y >= 1900 && y <= 1999 && !wrong.includes(y)) wrong.push(y);
  }
  const choices = [event.year, ...wrong.slice(0, 2)].map(String);
  return { kind: 'year', prompt: PROMPTS[lang].year, choices: shuffle(choices, random), answer: String(event.year) };
}

function placeQuestion(event: HistoricalEvent, pool: HistoricalEvent[], lang: QuizLang, random: () => number): QuizQuestion | null {
  const answer = event.country;
  const others = [...new Set(pool.map((e) => e.country))].filter(
    (c) => c !== answer && !c.includes(answer) && !answer.includes(c)
  );
  if (others.length < 2) return null;
  return { kind: 'place', prompt: PROMPTS[lang].place, choices: shuffle([answer, ...pick(others, 2, random)], random), answer };
}

function firstQuestion(event: HistoricalEvent, pool: HistoricalEvent[], lang: QuizLang, random: () => number): QuizQuestion | null {
  const others = pool.filter((e) => e.id !== event.id && Math.abs(e.year - event.year) >= 5 && titleOf(e, lang) !== titleOf(event, lang));
  if (others.length === 0) return null;
  const [other] = pick(others, 1, random);
  const earlier = other.year < event.year ? other : event;
  return {
    kind: 'first',
    prompt: PROMPTS[lang].first,
    choices: shuffle([titleOf(event, lang), titleOf(other, lang)], random),
    answer: titleOf(earlier, lang),
  };
}

function kindQuestion(event: HistoricalEvent, lang: QuizLang, random: () => number): QuizQuestion {
  const labels = KIND_LABELS[lang];
  const answer = labels[event.category];
  const wrong = pick(CATEGORIES.filter((c) => c !== event.category), 2, random).map((c) => labels[c]);
  return { kind: 'kind', prompt: PROMPTS[lang].kind, choices: shuffle([answer, ...wrong], random), answer };
}

/** The hand-written question for an event, with its answers in a stable shuffled order. */
export function factQuestion(event: HistoricalEvent, entry: BankQuestion, lang: QuizLang): QuizQuestion {
  const random = rng(hash(`${event.id}:fact:${lang}`));
  const answer = lang === 'hi' ? entry.aHi : entry.a;
  const wrong = lang === 'hi' ? entry.wHi : entry.w;
  return {
    kind: 'fact',
    prompt: lang === 'hi' ? entry.qHi : entry.q,
    choices: shuffle([answer, ...wrong], random),
    answer,
    why: lang === 'hi' ? entry.whyHi : entry.why,
  };
}

/**
 * The quiz for an event. With a hand-written question: that question first
 * (something that happened in the event), then "what happened?", then
 * "which came first?" or "what kind of event?". Without one: what happened,
 * when or where, and which came first or what kind.
 */
export function makeEventQuiz(
  event: HistoricalEvent,
  pool: HistoricalEvent[],
  lang: QuizLang,
  entry?: BankQuestion
): QuizQuestion[] {
  const generated = makeQuizSet(event, pool, lang);
  if (!entry) return generated;
  // Prefer questions about the event itself; "when/where" only fills a gap.
  const preferred = generated.filter((q) => q.kind !== 'year' && q.kind !== 'place');
  const rest = [...preferred, ...generated.filter((q) => !preferred.includes(q))];
  return [factQuestion(event, entry, lang), ...rest].slice(0, 3);
}

/** Three questions: what happened, then when or where, then which came first or what kind. */
export function makeQuizSet(event: HistoricalEvent, pool: HistoricalEvent[], lang: QuizLang = 'en'): QuizQuestion[] {
  const seed = hash(event.id);
  const random = rng(seed ^ (lang === 'hi' ? 0x9e3779b9 : 0));
  const questions: QuizQuestion[] = [];

  const what = whatQuestion(event, pool, lang, random);
  if (what) questions.push(what);

  const place = seed % 2 === 1 ? placeQuestion(event, pool, lang, random) : null;
  questions.push(place ?? yearQuestion(event, pool, lang, random));

  const first = (seed >>> 1) % 2 === 1 ? firstQuestion(event, pool, lang, random) : null;
  questions.push(first ?? kindQuestion(event, lang, random));

  return questions;
}

/** Kept for callers that want a single question (the second one: year or place). */
export function makeQuiz(event: HistoricalEvent, pool: HistoricalEvent[]): QuizQuestion {
  const set = makeQuizSet(event, pool, 'en');
  return set.find((q) => q.kind === 'year' || q.kind === 'place') ?? set[0];
}
