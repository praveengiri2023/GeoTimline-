/**
 * Text-to-speech through the browser's built-in Web Speech API.
 * It is free, needs no API key and uses the voices installed on the device.
 *
 * To give an even, professional flow this module:
 *   - ranks the installed voices per language (English or Hindi) and picks the
 *     best one (neural "Natural"/"Online", Google and Apple Premium voices
 *     first, novelty and robotic voices never);
 *   - speaks the title and the description as two phrases with ONE short,
 *     fixed pause between them, and speaks the description in whole passages
 *     (not sentence by sentence), so there are no random long gaps;
 *   - measures how fast each voice really talks and adjusts the rate so every
 *     voice sounds the same pace (no more "sometimes too fast");
 *   - rewrites initials, acronyms and number ranges so they are read clearly,
 *     and says years in Hindi as words ("उन्नीस सौ तीस");
 *   - keeps long passages short enough, and nudges Chrome's online voices,
 *     so stories are never cut off half-way;
 *   - can play a soft two-note chime to mark a new stop in the tour.
 */

export type Lang = 'en' | 'hi';

export const isSpeechSupported = (): boolean =>
  typeof window !== 'undefined' &&
  'speechSynthesis' in window &&
  'SpeechSynthesisUtterance' in window;

/* ------------------------------ preferences ------------------------------ */

export const DEFAULT_RATE = 0.92;
const PREF_KEY = 'geotimeline.voice.v2';

export interface VoicePrefs {
  language: Lang;
  /** Chosen voice per language; null = automatic (best available) */
  names: Record<Lang, string | null>;
  rate: number;
}

const DEFAULT_PREFS: VoicePrefs = { language: 'en', names: { en: null, hi: null }, rate: DEFAULT_RATE };

export function loadVoicePrefs(): VoicePrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREF_KEY);
    if (!raw) return DEFAULT_PREFS;
    const p = JSON.parse(raw) as Partial<VoicePrefs>;
    return {
      language: p.language === 'hi' ? 'hi' : 'en',
      names: {
        en: typeof p.names?.en === 'string' ? p.names.en : null,
        hi: typeof p.names?.hi === 'string' ? p.names.hi : null,
      },
      rate: typeof p.rate === 'number' && p.rate >= 0.6 && p.rate <= 1.3 ? p.rate : DEFAULT_RATE,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveVoicePrefs(prefs: VoicePrefs): void {
  try {
    window.localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
  } catch {
    // storage disabled: the choice just is not remembered
  }
}

/* ------------------------------ voice ranking ----------------------------- */

const LANG_PREFIX: Record<Lang, string> = { en: 'en', hi: 'hi' };

/** Novelty and robotic voices that must never be chosen automatically. */
const BAD_VOICES =
  /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|junior|kathy|organ|princess|ralph|superstar|trinoids|whisper|wobble|zarvox|fred|espeak|compact)\b/i;

export function scoreVoice(voice: SpeechSynthesisVoice, lang: Lang = 'en'): number {
  const code = voice.lang.toLowerCase().replace('_', '-');
  if (!code.startsWith(LANG_PREFIX[lang])) return -1000;

  let score = 0;
  if (lang === 'en') {
    if (code === 'en-in') score += 40;
    else if (code === 'en-gb') score += 28;
    else if (code === 'en-us') score += 24;
    else if (code === 'en-au') score += 18;
    else score += 10;
  } else {
    score += code === 'hi-in' ? 40 : 20;
  }

  const name = voice.name;
  if (/natural|neural/i.test(name)) score += 80; // Microsoft Edge neural voices
  if (/online/i.test(name)) score += 30;
  if (/premium|enhanced/i.test(name)) score += 55; // Apple high-quality voices
  if (/siri/i.test(name)) score += 50;
  if (/google/i.test(name)) score += 35; // Chrome / Android
  if (/neerja|prabhat|ravi|veena|rishi|aria|jenny|sonia|libby|ryan|guy|samantha|daniel|karen|moira|serena|oliver|swara|madhur|lekha|kalpana|hemant/i.test(name))
    score += 12;
  if (/zira|david|mark|hazel|george|susan/i.test(name)) score -= 10; // older Windows desktop voices
  if (BAD_VOICES.test(name)) score -= 500;
  return score;
}

/** Installed voices for a language, best first. */
export function getVoicesFor(lang: Lang): SpeechSynthesisVoice[] {
  if (!isSpeechSupported()) return [];
  return window.speechSynthesis
    .getVoices()
    .filter((v) => scoreVoice(v, lang) > -1000)
    .sort((a, b) => scoreVoice(b, lang) - scoreVoice(a, lang));
}

/** The chosen voice if it is installed, otherwise the best available one. */
export function pickVoice(lang: Lang, preferredName?: string | null): SpeechSynthesisVoice | null {
  const voices = getVoicesFor(lang);
  if (preferredName) {
    const chosen = voices.find((v) => v.name === preferredName);
    if (chosen) return chosen;
  }
  return voices.find((v) => scoreVoice(v, lang) > -400) ?? null;
}

/* ------------------------------ text clean-up ----------------------------- */

const SPOKEN_FORMS: ReadonlyArray<[RegExp, string]> = [
  [/\bDr\.\s/g, 'Doctor '],
  [/\bMr\.\s/g, 'Mister '],
  [/\bMrs\.\s/g, 'Missus '],
  [/\bISRO\b/g, 'I S R O'],
  [/\bINA\b/g, 'I N A'],
  [/\bUSSR\b/g, 'U S S R'],
  [/\bDNA\b/g, 'D N A'],
  [/\bUS\b/g, 'U S'],
  [/\bUN\b/g, 'U N'],
  [/\bUK\b/g, 'U K'],
  [/\bWWI\b/g, 'World War One'],
  [/\bWWII\b/g, 'World War Two'],
  [/\s&\s/g, ' and '],
];

/** Makes text easier for a speech engine to read clearly. */
export function prepareForSpeech(text: string, lang: Lang = 'en'): string {
  let out = text.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, ''); // emoji
  if (lang === 'en') {
    out = out.replace(/\b([A-Z])\.\s(?=[A-Z])/g, '$1 '); // "B. R. Ambedkar" -> "B R Ambedkar"
    for (const [pattern, spoken] of SPOKEN_FORMS) out = out.replace(pattern, spoken);
    out = out.replace(/(\d)\s*[-\u2013\u2014]\s*(\d)/g, '$1 to $2'); // "14-15" -> "14 to 15"
  } else {
    out = out.replace(/(^|\s)डॉ\.\s*/g, '$1डॉक्टर '); // \b does not work with Devanagari
    out = out.replace(/(\d)\s*[-\u2013\u2014]\s*(\d)/g, '$1 से $2');
    out = out.replace(/(?<![\d.])(19\d\d)(?![\d.])/g, (year) => hindiYear(Number(year)));
  }
  return out.replace(/\s+/g, ' ').trim();
}

/** Hindi number words 1-99 (Hindi numbers are not regular, so they are listed). */
const HINDI_1_99 = (
  'एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस ' +
  'इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस ' +
  'इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ ' +
  'इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्यासी अस्सी ' +
  'इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पंचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे'
).split(' ');

/** 1930 -> "उन्नीस सौ तीस", the way years are said in Hindi. */
export function hindiYear(year: number): string {
  if (year < 1900 || year > 1999) return String(year);
  const rest = year - 1900;
  return rest === 0 ? 'उन्नीस सौ' : `उन्नीस सौ ${HINDI_1_99[rest - 1]}`;
}

const wordCount = (text: string): number => text.split(/\s+/).filter(Boolean).length;

/** Sentences, then merged into passages of up to ~220 characters. */
function toPassages(text: string, maxChars = 180): string[] {
  const sentences = (text.match(/[^.!?\u0964]+[.!?\u0964]+|[^.!?\u0964]+$/g) ?? [text])
    .map((s) => s.trim())
    .filter(Boolean);
  const passages: string[] = [];
  for (const sentence of sentences) {
    const last = passages[passages.length - 1];
    if (last && last.length + sentence.length + 1 <= maxChars) passages[passages.length - 1] = `${last} ${sentence}`;
    else passages.push(sentence);
  }
  return passages;
}

/* ------------------------------ even pacing -------------------------------- */

/** Target speaking pace at the "Clear" speed, in words per second (Hindi words are shorter). */
const TARGET_WPS: Record<Lang, number> = { en: 2.3, hi: 2.5 };
/** Measured words per second at rate 1.0, per voice (learned while speaking). */
const pace = new Map<string, number>();

const effectiveRate = (voiceKey: string, userRate: number, lang: Lang): number => {
  const base = pace.get(voiceKey);
  if (!base) return userRate;
  const wanted = TARGET_WPS[lang] * (userRate / DEFAULT_RATE);
  return Math.min(1.5, Math.max(0.6, wanted / base));
};

/* --------------------------------- speaking ------------------------------- */

/** Cancels whatever is currently being spoken, including a pause between phrases. */
let cancelCurrent: (() => void) | null = null;

export function stopSpeaking(): void {
  cancelCurrent?.();
  cancelCurrent = null;
  if (isSpeechSupported()) window.speechSynthesis.cancel();
}

/** The fixed pause after each part (year, title) before the next one. */
const PART_PAUSE_MS = 450;

export interface SpeakOptions {
  language?: Lang;
  voiceName?: string | null;
  rate?: number;
  /** Called once, after the last passage finished (not when cancelled) */
  onEnd?: () => void;
  /** Pause after each part in ms (defaults to PART_PAUSE_MS); index = part */
  pauses?: number[];
}

/**
 * Speaks one or more parts (for example [title, description]). Returns a
 * function that cancels everything. Only one speech runs at a time.
 */
export function speak(parts: string | string[], options: SpeakOptions = {}): () => void {
  if (!isSpeechSupported()) {
    options.onEnd?.();
    return () => undefined;
  }
  stopSpeaking(); // a new speech replaces the old one completely
  const synth = window.speechSynthesis;
  const lang = options.language ?? 'en';
  const userRate = options.rate ?? DEFAULT_RATE;
  const cleaned = (Array.isArray(parts) ? parts : [parts]).map((p) => prepareForSpeech(p, lang)).filter(Boolean);

  // Each part is spoken as whole passages; only the gap after a part is a pause.
  const queue: Array<{ text: string; pause: number }> = [];
  cleaned.forEach((part, partIndex) => {
    const passages = toPassages(part);
    passages.forEach((text, i) => {
      const lastOfPart = i === passages.length - 1;
      const lastOverall = lastOfPart && partIndex === cleaned.length - 1;
      queue.push({ text, pause: lastOverall ? 0 : lastOfPart ? options.pauses?.[partIndex] ?? PART_PAUSE_MS : 0 });
    });
  });

  let cancelled = false;
  let index = 0;
  const timers: number[] = [];

  const next = () => {
    if (cancelled) return;
    const item = queue[index];
    if (!item) {
      options.onEnd?.();
      return;
    }
    index += 1;

    const utterance = new SpeechSynthesisUtterance(item.text);
    const voice = pickVoice(lang, options.voiceName);
    const voiceKey = `${voice?.name ?? 'default'}|${lang}`;
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else {
      utterance.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    }
    const usedRate = effectiveRate(voiceKey, userRate, lang);
    utterance.rate = usedRate;
    utterance.pitch = 1; // natural pitch sounds more professional than a raised one
    utterance.volume = 1;

    let startedAt = 0;
    let keepAlive = 0;
    utterance.onstart = () => {
      startedAt = performance.now();
      // Chrome silently stops online (network) voices after about 15 seconds.
      // A quick pause/resume every 10 seconds keeps them talking.
      if (voice && !voice.localService && /Chrome/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent)) {
        keepAlive = window.setInterval(() => {
          if (!synth.speaking) return;
          synth.pause();
          synth.resume();
        }, 10000);
        timers.push(keepAlive);
      }
    };
    const advance = () => {
      window.clearInterval(keepAlive);
      if (cancelled) return;
      // Learn this voice's real speed from passages long enough to measure.
      const words = wordCount(item.text);
      if (startedAt > 0 && words >= 6) {
        const seconds = (performance.now() - startedAt) / 1000;
        if (seconds > 0.8) {
          const measured = words / seconds / usedRate; // words per second at rate 1.0
          const old = pace.get(voiceKey);
          pace.set(voiceKey, old ? old * 0.5 + measured * 0.5 : measured);
        }
      }
      if (item.pause > 0) timers.push(window.setTimeout(next, item.pause));
      else next();
    };
    utterance.onend = advance;
    utterance.onerror = (event) => {
      // Cancelled by someone else (another speech started): stop quietly.
      if (event.error === 'interrupted' || event.error === 'canceled') {
        cancelled = true;
        return;
      }
      advance(); // any other failure should not freeze the tour
    };
    synth.speak(utterance);
  };

  // A short pause after cancel() makes speak() reliable in Chrome.
  timers.push(window.setTimeout(next, 80));

  const cancel = () => {
    cancelled = true;
    timers.forEach((t) => {
      window.clearTimeout(t);
      window.clearInterval(t);
    });
    synth.cancel();
    if (cancelCurrent === cancel) cancelCurrent = null;
  };
  cancelCurrent = cancel;
  return cancel;
}

/** true if a voice for the language is installed (also true while the voice list is still loading). */
export function hasVoiceFor(lang: Lang): boolean {
  if (!isSpeechSupported()) return false;
  const all = window.speechSynthesis.getVoices();
  return all.length === 0 || getVoicesFor(lang).length > 0;
}

/* ---------------------------------- chime --------------------------------- */

let audio: AudioContext | null = null;

/**
 * Browsers only allow sound after a tap or click, so call this inside the
 * click that starts a tour; the chimes that follow can then play.
 */
export function unlockAudio(): void {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    audio ??= new Ctx();
    if (audio.state === 'suspended') void audio.resume();
  } catch {
    // audio not available
  }
}

/** A soft, short two-note chime that marks a new stop in the tour. */
export function playChime(): void {
  try {
    if (!audio || audio.state !== 'running') return; // not unlocked by a click yet
    const now = audio.currentTime;
    [659.25, 880].forEach((freq, i) => {
      const osc = audio!.createOscillator();
      const gain = audio!.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = now + i * 0.14;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.06, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.45);
      osc.connect(gain).connect(audio!.destination);
      osc.start(start);
      osc.stop(start + 0.5);
    });
  } catch {
    // audio not available: the tour simply has no chime
  }
}
