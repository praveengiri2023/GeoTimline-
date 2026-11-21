import type { Lang } from '@/lib/speech';
import type { HistoricalEvent } from '@/types/event';

/** Title in the chosen language (falls back to English when no translation exists). */
export const titleIn = (event: HistoricalEvent, lang: Lang): string =>
  lang === 'hi' && event.titleHi.trim() !== '' ? event.titleHi : event.title;

/** Story in the chosen language (falls back to English, then to the short summary). */
export function storyIn(event: HistoricalEvent, lang: Lang): string {
  if (lang === 'hi' && event.kidStoryHi.trim() !== '') return event.kidStoryHi;
  return event.kidStory.trim() !== '' ? event.kidStory : event.shortSummary;
}

/** What is read aloud: only the title and the description. */
export const narrationParts = (event: HistoricalEvent, lang: Lang): string[] => [
  titleIn(event, lang),
  storyIn(event, lang),
];

/** The language the text really is in (English when there is no Hindi text). */
export const spokenLanguage = (event: HistoricalEvent, lang: Lang): Lang =>
  lang === 'hi' && event.kidStoryHi.trim() !== '' ? 'hi' : 'en';
