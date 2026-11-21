import { create } from 'zustand';
import { MAX_TOURS, loadCustomTours, saveCustomTours, type CustomTour } from '@/lib/customTours';
import { loadProgress, saveProgress } from '@/lib/progress';
import { loadVoicePrefs, saveVoicePrefs, type Lang } from '@/lib/speech';
import type { HistoricalEvent } from '@/types/event';

export const MIN_YEAR = 1900;
export const MAX_YEAR = 1999;
/** Default window: India's freedom-struggle years. */
export const DEFAULT_FROM = 1900;
export const DEFAULT_TO = 1947;

export type Importance = 'all' | 'major' | 'minor';

interface TimelineState {
  /** Lower and upper limit of the year filter (inclusive) */
  yearFrom: number;
  yearTo: number;
  selectedRegion: string;
  selectedCategory: string;
  /** Show only big events, only smaller events, or both */
  importance: Importance;
  /** Free-text search over title, country and summary */
  searchQuery: string;
  /** Show only India-related events (the app's default focus) */
  indiaOnly: boolean;
  selectedEvent: HistoricalEvent | null;
  isPlaying: boolean;

  /** Cinematic tour state */
  isTourActive: boolean;
  /** Event the tour camera is currently focused on (drives the map, not the drawer) */
  tourEventId: string | null;
  /** The events the running tour visits, in order, and the current position */
  tourEvents: HistoricalEvent[];
  tourStep: number;
  /** Name of the running tour when it is a custom tour, otherwise null */
  tourName: string | null;
  /** true while the tour is paused (camera stays, voice and timers stop) */
  tourPaused: boolean;
  /** Tours created by the visitor (saved in this browser) */
  customTours: CustomTour[];
  /** Read the tour out loud */
  voiceEnabled: boolean;
  /** Audio language, chosen voice per language and speaking speed; remembered in the browser */
  language: Lang;
  voiceNames: Record<Lang, string | null>;
  voiceRate: number;
  /** Small timeline bar (true) or the full bar with year windows (false) */
  dockCompact: boolean;
  /** Welcome card for first-time visitors */
  showWelcome: boolean;
  /** Ids of events the visitor has opened (drawer or tour), saved in this browser */
  explored: string[];
  /** Ids of events whose quiz was answered correctly: one star each */
  stars: string[];

  setYearFrom: (year: number) => void;
  setYearTo: (year: number) => void;
  setYearRange: (from: number, to: number) => void;
  setSelectedRegion: (region: string) => void;
  setSelectedCategory: (category: string) => void;
  setImportance: (importance: Importance) => void;
  setSearchQuery: (query: string) => void;
  setIndiaOnly: (indiaOnly: boolean) => void;
  setSelectedEvent: (event: HistoricalEvent | null) => void;
  togglePlay: () => void;
  setIsPlaying: (playing: boolean) => void;

  startTour: (events: HistoricalEvent[], name?: string) => void;
  stopTour: () => void;
  setTourEventId: (id: string | null) => void;
  setTourStep: (step: number) => void;
  setTourPaused: (paused: boolean) => void;
  hydrateCustomTours: () => void;
  saveCustomTour: (tour: CustomTour) => void;
  deleteCustomTour: (id: string) => void;
  setVoiceEnabled: (enabled: boolean) => void;
  setLanguage: (language: Lang) => void;
  setVoiceName: (language: Lang, name: string | null) => void;
  setVoiceRate: (rate: number) => void;
  setDockCompact: (compact: boolean) => void;
  dismissWelcome: () => void;
  openWelcome: () => void;
  hydrateProgress: () => void;
  addStar: (id: string) => void;
  resetProgress: () => void;
}

const clampYear = (year: number): number =>
  Math.min(MAX_YEAR, Math.max(MIN_YEAR, Math.round(year)));

const initialVoice = loadVoicePrefs();

export const useTimelineStore = create<TimelineState>((set) => ({
  yearFrom: DEFAULT_FROM,
  yearTo: DEFAULT_TO,
  selectedRegion: 'All',
  selectedCategory: 'All',
  importance: 'all',
  searchQuery: '',
  indiaOnly: true,
  selectedEvent: null,
  isPlaying: false,
  isTourActive: false,
  tourEventId: null,
  tourEvents: [],
  tourStep: 0,
  tourName: null,
  tourPaused: false,
  customTours: [],
  voiceEnabled: true,
  language: initialVoice.language,
  voiceNames: initialVoice.names,
  voiceRate: initialVoice.rate,
  dockCompact: true,
  showWelcome: true,
  explored: [],
  stars: [],

  // The lower limit can never pass the upper limit, and vice versa.
  setYearFrom: (year) =>
    set((state) =>
      Number.isFinite(year) ? { yearFrom: Math.min(clampYear(year), state.yearTo) } : {}
    ),
  setYearTo: (year) =>
    set((state) =>
      Number.isFinite(year) ? { yearTo: Math.max(clampYear(year), state.yearFrom) } : {}
    ),
  setYearRange: (from, to) =>
    set(() => {
      if (!Number.isFinite(from) || !Number.isFinite(to)) return {};
      const a = clampYear(from);
      const b = clampYear(to);
      return { yearFrom: Math.min(a, b), yearTo: Math.max(a, b) };
    }),
  setSelectedRegion: (region) => set({ selectedRegion: region }),
  setSelectedCategory: (category) => set({ selectedCategory: category }),
  setImportance: (importance) => set({ importance }),
  setSearchQuery: (query) => set({ searchQuery: query }),
  setIndiaOnly: (indiaOnly) => set({ indiaOnly }),
  // Opening an event also counts it as explored.
  setSelectedEvent: (event) =>
    set((state) => ({ selectedEvent: event, ...withExplored(state, event?.id ?? null) })),
  togglePlay: () => set((state) => ({ isPlaying: !state.isPlaying })),
  setIsPlaying: (playing) => set({ isPlaying: playing }),

  // Starting a tour pauses auto-play and closes any open drawer. It does NOT
  // touch the filters. The tour visits the events it is given, in that order:
  // what is on the map, or the stops of a custom tour.
  startTour: (events, name) =>
    set({
      isTourActive: true,
      isPlaying: false,
      selectedEvent: null,
      tourEventId: null,
      tourEvents: events,
      tourStep: 0,
      tourName: name ?? null,
      tourPaused: false,
      showWelcome: false,
    }),
  stopTour: () =>
    set({ isTourActive: false, tourEventId: null, tourEvents: [], tourStep: 0, tourName: null, tourPaused: false }),
  setTourEventId: (id) => set((state) => ({ tourEventId: id, ...withExplored(state, id) })),
  setTourStep: (step) => set({ tourStep: step }),
  setTourPaused: (paused) => set({ tourPaused: paused }),

  // Custom tours live in this browser; they are read once the page has loaded
  // so the server-rendered and first client render match.
  hydrateCustomTours: () => set({ customTours: loadCustomTours() }),
  saveCustomTour: (tour) =>
    set((state) => {
      const rest = state.customTours.filter((t) => t.id !== tour.id);
      const customTours = [tour, ...rest].slice(0, MAX_TOURS);
      saveCustomTours(customTours);
      return { customTours };
    }),
  deleteCustomTour: (id) =>
    set((state) => {
      const customTours = state.customTours.filter((t) => t.id !== id);
      saveCustomTours(customTours);
      return { customTours };
    }),

  setVoiceEnabled: (enabled) => set({ voiceEnabled: enabled }),
  setLanguage: (language) =>
    set((state) => {
      saveVoicePrefs({ language, names: state.voiceNames, rate: state.voiceRate });
      return { language };
    }),
  setVoiceName: (language, name) =>
    set((state) => {
      const names = { ...state.voiceNames, [language]: name };
      saveVoicePrefs({ language: state.language, names, rate: state.voiceRate });
      return { voiceNames: names };
    }),
  setVoiceRate: (rate) =>
    set((state) => {
      saveVoicePrefs({ language: state.language, names: state.voiceNames, rate });
      return { voiceRate: rate };
    }),
  setDockCompact: (compact) => set({ dockCompact: compact }),
  dismissWelcome: () => set({ showWelcome: false }),
  openWelcome: () => set({ showWelcome: true }),

  // Progress is read once the page has loaded so the server and first client render match.
  hydrateProgress: () => set(loadProgress()),
  addStar: (id) =>
    set((state) => {
      if (state.stars.includes(id)) return {};
      const stars = [...state.stars, id];
      saveProgress({ explored: state.explored, stars });
      return { stars };
    }),
  resetProgress: () =>
    set(() => {
      saveProgress({ explored: [], stars: [] });
      return { explored: [], stars: [] };
    }),
}));

/** Adds an event to the explored list (and saves it) the first time it is opened. */
function withExplored(state: TimelineState, id: string | null): Partial<TimelineState> {
  if (!id || state.explored.includes(id)) return {};
  const explored = [...state.explored, id];
  saveProgress({ explored, stars: state.stars });
  return { explored };
}
