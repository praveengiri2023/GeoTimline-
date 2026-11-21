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
    <div className="mt-2 space-y-2 rounded-md border border-rule bg-paper p-3 text-sm text-ink">
      <label className="flex items-center gap-2">
        <span className="kicker w-20 shrink-0 text-ink-muted">Language</span>
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value === 'hi' ? 'hi' : 'en')}
          aria-label="Audio language"
          className="h-11 min-w-0 flex-1 rounded-md border border-rule-strong bg-paper-raised px-2 text-sm text-ink md:h-9"
        >
          <option value="en">English</option>
          <option value="hi">हिन्दी (Hindi)</option>
        </select>
      </label>
      <label className="flex items-center gap-2">
        <span className="kicker w-20 shrink-0 text-ink-muted">Voice</span>
        <select
          value={voiceName ?? ''}
          onChange={(e) => setVoiceName(language, e.target.value === '' ? null : e.target.value)}
          aria-label="Voice"
          className="h-11 min-w-0 flex-1 rounded-md border border-rule-strong bg-paper-raised px-2 text-sm text-ink md:h-9"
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
        <p className="rounded-md border border-warn/30 bg-warn-soft p-2 text-xs text-warn">
          No Hindi voice was found on this device. On Windows add one in Settings, Time and language,
          Speech; Edge also offers free Hindi voices. Android and iPhone already include Hindi.
        </p>
      )}
      <label className="flex items-center gap-2">
        <span className="kicker w-20 shrink-0 text-ink-muted">Speed</span>
        <select
          value={rateValue}
          onChange={(e) => setVoiceRate(Number(e.target.value))}
          aria-label="Speaking speed"
          className="h-11 min-w-0 flex-1 rounded-md border border-rule-strong bg-paper-raised px-2 text-sm text-ink md:h-9"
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
          className="flex h-11 items-center gap-1.5 rounded-md border border-ink px-3 text-sm font-semibold text-ink hover:bg-ink hover:text-paper-raised md:h-9"
        >
          <Play className="h-4 w-4" aria-hidden="true" />
          Test voice
        </button>
      )}
      <p className="text-xs leading-5 text-ink-muted">
        Voices come from your device. Voices marked ★ (for example Microsoft &ldquo;Natural&rdquo; voices in Edge)
        sound the most natural. The speed is evened out automatically for every voice.
      </p>
    </div>
  );
}
