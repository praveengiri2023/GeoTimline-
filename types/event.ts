export const CATEGORIES = ['war', 'science', 'politics', 'culture'] as const;
export type Category = (typeof CATEGORIES)[number];

export const REGIONS = [
  'Europe',
  'Asia',
  'Americas',
  'Africa',
  'Oceania',
  'Middle East',
] as const;
export type Region = (typeof REGIONS)[number];

export const MAX_SUMMARY_LENGTH = 120;

export interface HistoricalEvent {
  id: string;
  title: string;
  year: number;
  /** Human-readable date, e.g. "July 20, 1969" */
  dateString: string;
  /** Latitude in degrees, valid range -90 to 90 */
  lat: number;
  /** Longitude in degrees, valid range -180 to 180 */
  lng: number;
  country: string;
  region: Region;
  category: Category;
  /** true for top historical landmarks */
  isMajor: boolean;
  /** true for events in or directly connected to India */
  indiaRelated: boolean;
  /** Max 120 characters */
  shortSummary: string;
  /** Simple, friendly 2-3 sentence story for children (also read aloud) */
  kidStory: string;
  /** Hindi title and story, used when the audio language is Hindi */
  titleHi: string;
  kidStoryHi: string;
  fullDescription: string;
  /** English Wikipedia article title, used to load the photo and a link */
  wikipediaTitle: string;
}
