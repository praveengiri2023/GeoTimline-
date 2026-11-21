import { hasVoiceFor, type Lang } from '@/lib/speech';
import type { HistoricalEvent } from '@/types/event';

/** Title in the chosen language (falls back to English when no translation exists). */
export const titleIn = (event: HistoricalEvent, lang: Lang): string =>
  lang === 'hi' && event.titleHi.trim() !== '' ? event.titleHi : event.title;

/** Story in the chosen language (falls back to English, then to the short summary). */
export function storyIn(event: HistoricalEvent, lang: Lang): string {
  if (lang === 'hi' && event.kidStoryHi.trim() !== '') return event.kidStoryHi;
  return event.kidStory.trim() !== '' ? event.kidStory : event.shortSummary;
}

/** A short spoken intro with the year, e.g. "The year 1930." or "साल 1930।" (said as words in Hindi). */
export const yearIntro = (event: HistoricalEvent, lang: Lang): string =>
  lang === 'hi' ? `साल ${event.year}।` : `The year ${event.year}.`;

/** What is read aloud: the year, the title and the story, in that order. */
export const narrationParts = (event: HistoricalEvent, lang: Lang): string[] => [
  yearIntro(event, lang),
  titleIn(event, lang),
  storyIn(event, lang),
];

/** Pauses after the year and after the title: short, then a little longer. */
export const NARRATION_PAUSES = [300, 550];

/**
 * What to say and in which language. If Hindi is wanted but the device has
 * no Hindi voice, the story is read in English instead of not at all.
 */
export function speechPlan(event: HistoricalEvent, lang: Lang): { lang: Lang; parts: string[]; fellBack: boolean } {
  const wanted = spokenLanguage(event, lang);
  if (wanted === 'hi' && !hasVoiceFor('hi')) {
    return { lang: 'en', parts: narrationParts(event, 'en'), fellBack: true };
  }
  return { lang: wanted, parts: narrationParts(event, wanted), fellBack: false };
}

/** The language the text really is in (English when there is no Hindi text). */
export const spokenLanguage = (event: HistoricalEvent, lang: Lang): Lang =>
  lang === 'hi' && event.kidStoryHi.trim() !== '' ? 'hi' : 'en';
