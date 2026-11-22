import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { factQuestion, makeEventQuiz } from '@/lib/quiz';
import { parseQuizBank } from '@/lib/quizBank';
import type { HistoricalEvent } from '@/types/event';

const events: HistoricalEvent[] = JSON.parse(readFileSync('public/data/events.json', 'utf8'));
const bank = parseQuizBank(JSON.parse(readFileSync('public/data/quiz.json', 'utf8')));

describe('quiz bank', () => {
  it('has a hand-written question for every event', () => {
    expect(Object.keys(bank).sort()).toEqual(events.map((e) => e.id).sort());
  });

  it.each(['en', 'hi'] as const)('gives every event three questions, led by its own question (%s)', (lang) => {
    for (const event of events) {
      const quiz = makeEventQuiz(event, events, lang, bank[event.id]);
      expect(quiz).toHaveLength(3);
      expect(quiz[0].kind).toBe('fact');
      expect(quiz[0].why?.length).toBeGreaterThan(0);
      expect(new Set(quiz.map((q) => q.kind)).size).toBe(3);
      for (const q of quiz) {
        expect(q.choices).toContain(q.answer);
        expect(new Set(q.choices).size).toBe(q.choices.length);
      }
    }
  });

  it('keeps the answer order stable for the same event and language', () => {
    const event = events[20];
    expect(factQuestion(event, bank[event.id], 'en')).toEqual(factQuestion(event, bank[event.id], 'en'));
  });

  it('puts the right answer in different positions across events', () => {
    const positions = new Set(events.map((e) => { const q = factQuestion(e, bank[e.id], 'en'); return q.choices.indexOf(q.answer); }));
    expect(positions).toEqual(new Set([0, 1, 2]));
  });

  it('uses the Hindi text in Hindi', () => {
    const event = events.find((e) => e.id === 'salt-march-1930')!;
    const q = factQuestion(event, bank[event.id], 'hi');
    expect(q.prompt).toBe(bank[event.id].qHi);
    expect(q.answer).toBe(bank[event.id].aHi);
  });

  it('ignores damaged entries instead of breaking', () => {
    expect(parseQuizBank(null)).toEqual({});
    expect(parseQuizBank([1, 2])).toEqual({});
    expect(parseQuizBank({ x: { q: 'Only a question' } })).toEqual({});
  });

  it('falls back to generated questions when an event has no hand-written one', () => {
    const quiz = makeEventQuiz(events[0], events, 'en', undefined);
    expect(quiz.map((q) => q.kind)).not.toContain('fact');
    expect(quiz).toHaveLength(3);
  });
});
