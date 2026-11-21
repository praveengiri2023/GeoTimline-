import { describe, expect, it } from 'vitest';
import { narrationParts, speechPlan, yearIntro } from '@/lib/narration';
import { hindiYear, prepareForSpeech } from '@/lib/speech';
import type { HistoricalEvent } from '@/types/event';

const event = {
  id: 'salt-march-1930',
  title: "Gandhi's Salt March",
  year: 1930,
  kidStory: 'Gandhi walked to the sea.',
  kidStoryHi: 'गांधीजी समुद्र तक पैदल गए।',
  titleHi: 'नमक सत्याग्रह',
  shortSummary: 'A walk to the sea.',
} as HistoricalEvent;

describe('hindiYear', () => {
  it.each([
    [1900, 'उन्नीस सौ'],
    [1905, 'उन्नीस सौ पाँच'],
    [1930, 'उन्नीस सौ तीस'],
    [1947, 'उन्नीस सौ सैंतालीस'],
    [1999, 'उन्नीस सौ निन्यानवे'],
  ])('%i -> %s', (year, words) => {
    expect(hindiYear(year)).toBe(words);
  });

  it('leaves other numbers alone', () => {
    expect(hindiYear(2001)).toBe('2001');
  });
});

describe('prepareForSpeech', () => {
  it('says years as words in Hindi, but not other numbers', () => {
    expect(prepareForSpeech('साल 1947। 240 मील', 'hi')).toBe('साल उन्नीस सौ सैंतालीस। 240 मील');
  });

  it('keeps English years as digits (English voices read them well)', () => {
    expect(prepareForSpeech('The year 1930.', 'en')).toBe('The year 1930.');
  });

  it('expands Dr. in Hindi and initials in English', () => {
    expect(prepareForSpeech('डॉ. आंबेडकर', 'hi')).toBe('डॉक्टर आंबेडकर');
    expect(prepareForSpeech('Dr. B. R. Ambedkar', 'en')).toBe('Doctor B R Ambedkar');
  });
});

describe('narration', () => {
  it('reads the year, then the title, then the story', () => {
    expect(narrationParts(event, 'en')).toEqual(['The year 1930.', "Gandhi's Salt March", 'Gandhi walked to the sea.']);
    expect(narrationParts(event, 'hi')).toEqual(['साल 1930।', 'नमक सत्याग्रह', 'गांधीजी समुद्र तक पैदल गए।']);
    expect(yearIntro(event, 'hi')).toBe('साल 1930।');
  });

  it('falls back to English when there is no speech engine or Hindi voice', () => {
    expect(speechPlan(event, 'hi')).toMatchObject({ lang: 'en', fellBack: true });
    expect(speechPlan(event, 'en')).toMatchObject({ lang: 'en', fellBack: false });
  });
});
