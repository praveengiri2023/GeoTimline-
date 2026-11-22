import { useEffect, useState } from 'react';

/** A hand-written question about one event, in English and Hindi (from data/quiz/). */
export interface BankQuestion {
  q: string;
  a: string;
  w: [string, string];
  why: string;
  qHi: string;
  aHi: string;
  wHi: [string, string];
  whyHi: string;
}

export type QuizBank = Record<string, BankQuestion>;

const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '' && v.length <= 400;
const isPair = (v: unknown): v is [string, string] => Array.isArray(v) && v.length === 2 && v.every(isText);

/** Keeps only well-formed entries, so a damaged file can never break the quiz. */
export function parseQuizBank(data: unknown): QuizBank {
  const bank: QuizBank = {};
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return bank;
  for (const [id, raw] of Object.entries(data as Record<string, unknown>)) {
    if (typeof raw !== 'object' || raw === null) continue;
    const q = raw as Record<string, unknown>;
    if (isText(q.q) && isText(q.a) && isPair(q.w) && isText(q.why) && isText(q.qHi) && isText(q.aHi) && isPair(q.wHi) && isText(q.whyHi)) {
      bank[id] = q as unknown as BankQuestion;
    }
  }
  return bank;
}

let cache: Promise<QuizBank> | null = null;

function loadQuizBank(): Promise<QuizBank> {
  cache ??= fetch('/data/quiz.json')
    .then((r) => (r.ok ? r.json() : {}))
    .then(parseQuizBank)
    .catch(() => {
      cache = null; // try again next time
      return {};
    });
  return cache;
}

/** The question bank, loaded once when the first quiz opens (null while loading). */
export function useQuizBank(): QuizBank | null {
  const [bank, setBank] = useState<QuizBank | null>(null);
  useEffect(() => {
    let alive = true;
    loadQuizBank().then((b) => alive && setBank(b));
    return () => {
      alive = false;
    };
  }, []);
  return bank;
}
