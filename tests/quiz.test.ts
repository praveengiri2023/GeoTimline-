import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { makeQuiz, makeQuizSet, summaryOf } from '@/lib/quiz';
import { parseProgress } from '@/lib/progress';
import type { HistoricalEvent } from '@/types/event';

const events: HistoricalEvent[] = JSON.parse(readFileSync('public/data/events.json', 'utf8'));
const india = events.filter((e) => e.indiaRelated);

describe('makeQuiz', () => {
  it.each([
    ['all events', events],
    ['India-only events', india],
    ['a tiny pool', events.slice(0, 2)],
  ])('gives every event three distinct choices including the answer (%s)', (_label, pool) => {
    for (const event of events) {
      const quiz = makeQuiz(event, pool);
      expect(quiz.choices).toHaveLength(3);
      expect(new Set(quiz.choices).size).toBe(3);
      expect(quiz.choices).toContain(quiz.answer);
      if (quiz.kind === 'year') {
        expect(quiz.answer).toBe(String(event.year));
        for (const c of quiz.choices) expect(Number(c)).toBeGreaterThanOrEqual(1900);
        for (const c of quiz.choices) expect(Number(c)).toBeLessThanOrEqual(1999);
      } else {
        expect(quiz.answer).toBe(event.country);
      }
    }
  });

  it('is stable for the same event, so the answers do not jump around', () => {
    const event = events[10];
    expect(makeQuiz(event, events)).toEqual(makeQuiz(event, events));
  });

  it('uses both question kinds', () => {
    const kinds = new Set(events.map((e) => makeQuiz(e, events).kind));
    expect(kinds).toEqual(new Set(['year', 'place']));
  });

  it('keeps wrong years at least three years away from the answer', () => {
    for (const event of events) {
      const quiz = makeQuiz(event, events);
      if (quiz.kind !== 'year') continue;
      for (const c of quiz.choices) if (c !== quiz.answer) expect(Math.abs(Number(c) - event.year)).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('makeQuizSet', () => {
  it.each(['en', 'hi'] as const)('gives every event three answerable questions in %s', (lang) => {
    for (const event of events) {
      const set = makeQuizSet(event, india.length > 5 ? events : india, lang);
      expect(set).toHaveLength(3);
      expect(new Set(set.map((q) => q.kind)).size).toBe(3);
      for (const q of set) {
        expect(q.choices).toContain(q.answer);
        expect(new Set(q.choices).size).toBe(q.choices.length);
        expect(q.prompt.length).toBeGreaterThan(0);
      }
      expect(set[0].kind).toBe('what');
      expect(set[0].answer).toBe(summaryOf(event, lang));
    }
  });

  it('asks about what happened, not only about places', () => {
    const kinds = new Set(events.flatMap((e) => makeQuizSet(e, events).map((q) => q.kind)));
    expect(kinds).toEqual(new Set(['what', 'year', 'place', 'first', 'kind']));
  });

  it('marks the earlier event as the answer to "which happened first"', () => {
    for (const event of events) {
      const q = makeQuizSet(event, events).find((x) => x.kind === 'first');
      if (!q) continue;
      const years = q.choices.map((title) => events.find((e) => e.title === title)!.year);
      expect(events.find((e) => e.title === q.answer)!.year).toBe(Math.min(...years));
    }
  });

  it('uses Hindi text in Hindi', () => {
    const event = events.find((e) => e.kidStoryHi.trim() !== '')!;
    const [what] = makeQuizSet(event, events, 'hi');
    expect(what.prompt).toBe('क्या हुआ था?');
    expect(/[\u0900-\u097F]/.test(what.answer)).toBe(true);
  });
});

describe('parseProgress', () => {
  it('reads valid progress and drops junk', () => {
    expect(parseProgress(JSON.stringify({ explored: ['a', 'a', 5, '', 'b'], stars: ['a'] }))).toEqual({
      explored: ['a', 'b'],
      stars: ['a'],
    });
  });

  it.each([null, '', 'not json', '42', '[]', '{"explored": "a"}'])('falls back to empty progress for %s', (raw) => {
    expect(parseProgress(raw)).toEqual({ explored: [], stars: [] });
  });
});
