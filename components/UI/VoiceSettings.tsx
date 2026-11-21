'use client';

import { useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import { getVoicesFor, isSpeechSupported, pickVoice, scoreVoice, speak, type Lang } from '@/lib/speech';
import { useTimelineStore } from '@/store/useTimelineStore';

const SPEEDS: ReadonlyArray<{ label: string; rate: number }> = [
  { label: 'Slow', rate: 0.8 },
  { label: 'Clear', rate: 0.92 },
  { label: 'Normal', rate: 1.0 },
  { label: 'Fast', rate: 1.12 },
];

const TEST_PHRASES: Record<Lang, string[]> = {
  en: ['Hello!', 'This is how I will read the stories to you.'],
  hi: ['नमस्ते!', 'मैं आपको कहानियाँ इसी तरह सुनाऊँगा।'],
};

/** Language, voice and speed pickers. Voices vary by device, so the visitor can choose. */
export default function VoiceSettings({ showTest }: { showTest: boolean }) {
  const language = useTimelineStore((s) => s.language);
  const voiceNames = useTimelineStore((s) => s.voiceNames);
  const voiceRate = useTimelineStore((s) => s.voiceRate);
  const setLanguage = useTimelineStore((s) => s.setLanguage);
  const setVoiceName = useTimelineStore((s) => s.setVoiceName);
  const setVoiceRate = useTimelineStore((s) => s.setVoiceRate);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const voiceName = voiceNames[language];

  useEffect(() => {
    if (!isSpeechSupported()) return;
    const update = () => setVoices(getVoicesFor(language));
    update();
    window.speechSynthesis.addEventListener('voiceschanged', update);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', update);
  }, [language]);

  const best = pickVoice(language, null);
  // Snap an unusual saved speed to the nearest choice so the menu always matches.
  const rateValue = SPEEDS.reduce((a, b) => (Math.abs(b.rate - voiceRate) < Math.abs(a.rate - voiceRate) ? b : a)).rate;

  return (
    <div className="mt-2 space-y-2 rounded-2xl border border-slate-600/60 bg-slate-800/80 p-3 text-sm text-slate-100">
      <label className="flex items-center gap-2">
        <span className="w-16 shrink-0 font-semibold">Language</span>
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value === 'hi' ? 'hi' : 'en')}
          aria-label="Audio language"
          className="min-w-0 flex-1 rounded-lg border border-slate-600 bg-slate-900 px-2 py-1.5 text-sm"
        >
          <option value="en">English</option>
          <option value="hi">हिन्दी (Hindi)</option>
        </select>
      </label>
      <label className="flex items-center gap-2">
        <span className="w-16 shrink-0 font-semibold">Voice</span>
        <select
          value={voiceName ?? ''}
          onChange={(e) => setVoiceName(language, e.target.value === '' ? null : e.target.value)}
          aria-label="Voice"
          className="min-w-0 flex-1 rounded-lg border border-slate-600 bg-slate-900 px-2 py-1.5 text-sm"
        >
          <option value="">Automatic{best ? ` (${best.name})` : ''}</option>
          {voices.map((v) => (
            <option key={v.name} value={v.name}>
              {v.name} ({v.lang}){scoreVoice(v, language) >= 100 ? ' ★' : ''}
            </option>
          ))}
        </select>
      </label>
      {language === 'hi' && voices.length === 0 && (
        <p className="rounded-lg border border-amber-300/40 bg-amber-500/10 p-2 text-xs text-amber-100">
          No Hindi voice was found on this device. On Windows add one in Settings, Time and language,
          Speech; Edge also offers free Hindi voices. Android and iPhone already include Hindi.
        </p>
      )}
      <label className="flex items-center gap-2">
        <span className="w-16 shrink-0 font-semibold">Speed</span>
        <select
          value={rateValue}
          onChange={(e) => setVoiceRate(Number(e.target.value))}
          aria-label="Speaking speed"
          className="min-w-0 flex-1 rounded-lg border border-slate-600 bg-slate-900 px-2 py-1.5 text-sm"
        >
          {SPEEDS.map((s) => (
            <option key={s.label} value={s.rate}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      {showTest && (
        <button
          type="button"
          onClick={() => speak(TEST_PHRASES[language], { language, voiceName, rate: voiceRate })}
          className="flex items-center gap-1.5 rounded-full border border-cyan-300/60 bg-cyan-500/20 px-3 py-1.5 text-sm font-bold text-cyan-50 hover:bg-cyan-500/30"
        >
          <Play className="h-4 w-4" aria-hidden="true" />
          Test voice
        </button>
      )}
      <p className="text-xs text-slate-400">
        Voices come from your device. Voices marked ★ (for example Microsoft &ldquo;Natural&rdquo; voices in Edge)
        sound the most natural. The speed is evened out automatically for every voice.
      </p>
    </div>
  );
}
