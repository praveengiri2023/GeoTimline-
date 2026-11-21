'use client';

import { useMemo, useState } from 'react';
import { Check, Star, X } from 'lucide-react';
import { makeQuiz } from '@/lib/quiz';
import { useTimelineStore } from '@/store/useTimelineStore';
import type { HistoricalEvent } from '@/types/event';

const TEXT = {
  en: {
    heading: 'Quick quiz',
    year: 'In which year did this happen?',
    place: 'Where did this happen?',
    star: 'Well done! You earned a star.',
    already: 'Well done! You already have the star for this one.',
    found: 'You got it! Answer on the first try to win a star.',
    wrong: 'Not quite. Try another answer!',
  },
  hi: {
    heading: 'छोटा सा सवाल',
    year: 'यह किस साल में हुआ?',
    place: 'यह कहाँ हुआ?',
    star: 'शाबाश! आपको एक सितारा मिला।',
    already: 'शाबाश! यह सितारा आपके पास पहले से है।',
    found: 'सही जवाब! पहली बार में सही जवाब देने पर सितारा मिलता है।',
    wrong: 'इस बार नहीं। दूसरा जवाब चुनें!',
  },
} as const;

/**
 * One question per event, answered with big buttons. A right answer earns a
 * star (once per event). Keyed by event, so it resets when the event changes.
 */
export default function QuizCard({ event, pool }: { event: HistoricalEvent; pool: HistoricalEvent[] }) {
  const language = useTimelineStore((s) => s.language);
  const stars = useTimelineStore((s) => s.stars);
  const addStar = useTimelineStore((s) => s.addStar);
  const quiz = useMemo(() => makeQuiz(event, pool), [event, pool]);
  const [wrong, setWrong] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);
  const [hadStar] = useState(() => stars.includes(event.id));

  const t = TEXT[language];

  // A wrong answer is crossed out and the child tries again; the answer is never given away.
  // The star is earned only by a right answer on the first try.
  const choose = (choice: string) => {
    if (solved || wrong.includes(choice)) return;
    if (choice !== quiz.answer) {
      setWrong((w) => [...w, choice]);
      return;
    }
    setSolved(true);
    if (wrong.length === 0) addStar(event.id);
  };

  let feedback: string | null = null;
  if (solved) feedback = wrong.length > 0 ? t.found : hadStar ? t.already : t.star;
  else if (wrong.length > 0) feedback = t.wrong;

  return (
    <section aria-labelledby="quiz-heading" className="rounded-lg border border-rule bg-paper p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 id="quiz-heading" className="kicker text-ink-faint">
          {t.heading}
        </h3>
        {stars.includes(event.id) && (
          <Star className="h-5 w-5 fill-star text-star" aria-label="Star earned" />
        )}
      </div>
      <p className="mt-1 font-serif text-xl font-semibold leading-snug text-ink" lang={language}>
        {quiz.kind === 'year' ? t.year : t.place}
      </p>

      <div className={`mt-3 grid gap-2 ${quiz.kind === 'year' ? 'grid-cols-3' : 'grid-cols-1'}`}>
        {quiz.choices.map((choice) => {
          const isWrong = wrong.includes(choice);
          const isRight = solved && choice === quiz.answer;
          let look = 'border-rule-strong bg-paper-raised text-ink hover:border-ink hover:bg-paper-sunk';
          if (isRight) look = 'border-ok bg-ok-soft text-ok';
          else if (isWrong) look = 'border-accent/50 bg-accent-soft text-accent line-through';
          else if (solved) look = 'border-rule bg-paper-raised text-ink-faint';
          const inactive = solved || isWrong;
          return (
            <button
              key={choice}
              type="button"
              onClick={() => choose(choice)}
              aria-disabled={inactive}
              className={`flex min-h-12 items-center justify-center gap-2 rounded-md border-2 px-3 text-center font-semibold transition-colors duration-150 ${
                quiz.kind === 'year' ? 'tnum font-serif text-xl' : 'text-base'
              } ${look} ${inactive ? 'cursor-default' : ''}`}
            >
              {isRight && <Check className="h-5 w-5 shrink-0" aria-hidden="true" />}
              {isWrong && <X className="h-5 w-5 shrink-0" aria-hidden="true" />}
              {choice}
              {isWrong && <span className="sr-only">(wrong)</span>}
              {isRight && <span className="sr-only">(right)</span>}
            </button>
          );
        })}
      </div>

      <p
        aria-live="polite"
        className={`mt-3 min-h-6 font-semibold ${solved ? 'text-ok' : 'text-accent'}`}
        lang={language}
      >
        {solved && wrong.length === 0 && <Star className="mr-1.5 inline h-5 w-5 fill-star align-[-3px] text-star" aria-hidden="true" />}
        {feedback}
      </p>
    </section>
  );
}
