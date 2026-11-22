'use client';

import { useMemo, useState } from 'react';
import { ArrowRight, Check, Lightbulb, PartyPopper, Star, X } from 'lucide-react';
import { makeEventQuiz, type QuizQuestion } from '@/lib/quiz';
import { useQuizBank } from '@/lib/quizBank';
import { useTimelineStore } from '@/store/useTimelineStore';
import type { HistoricalEvent } from '@/types/event';

const TEXT = {
  en: {
    heading: 'Quick quiz',
    of: (n: number, total: number) => `Question ${n} of ${total}`,
    star: 'Well done! You earned a star.',
    already: 'Well done! You already have this star.',
    found: 'You got it! Answer on the first try to win a star.',
    wrong: 'Not quite. Try another answer!',
    next: 'Next question',
    know: 'Did you know?',
    loading: 'Getting your questions ready…',
    done: (stars: number, total: number) => `Quiz finished! You won ${stars} of ${total} stars here.`,
  },
  hi: {
    heading: 'छोटा सा क्विज़',
    of: (n: number, total: number) => `सवाल ${n} / ${total}`,
    star: 'शाबाश! आपको एक सितारा मिला।',
    already: 'शाबाश! यह सितारा आपके पास पहले से है।',
    found: 'सही जवाब! पहली बार में सही जवाब देने पर सितारा मिलता है।',
    wrong: 'इस बार नहीं। दूसरा जवाब चुनें!',
    next: 'अगला सवाल',
    know: 'क्या आप जानते हैं?',
    loading: 'सवाल तैयार हो रहे हैं…',
    done: (stars: number, total: number) => `क्विज़ पूरा! यहाँ आपने ${total} में से ${stars} सितारे जीते।`,
  },
} as const;

const starKey = (event: HistoricalEvent, q: QuizQuestion) => `${event.id}:${q.kind}`;

/** One question at a time. A wrong pick is crossed out (the answer is never given away). */
function Question({
  question,
  hadStar,
  onSolved,
}: {
  question: QuizQuestion;
  hadStar: boolean;
  onSolved: (firstTry: boolean) => void;
}) {
  const language = useTimelineStore((s) => s.language);
  const [wrong, setWrong] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);
  const t = TEXT[language];
  const compact = question.kind === 'year';

  const choose = (choice: string) => {
    if (solved || wrong.includes(choice)) return;
    if (choice !== question.answer) {
      setWrong((w) => [...w, choice]);
      return;
    }
    setSolved(true);
    onSolved(wrong.length === 0);
  };

  let feedback: string | null = null;
  if (solved) feedback = wrong.length > 0 ? t.found : hadStar ? t.already : t.star;
  else if (wrong.length > 0) feedback = t.wrong;

  return (
    <>
      <p className="mt-1 font-serif text-xl font-semibold leading-snug text-ink" lang={language}>
        {question.prompt}
      </p>
      <div className={`mt-3 grid gap-2 ${compact ? 'grid-cols-3' : 'grid-cols-1'}`}>
        {question.choices.map((choice) => {
          const isWrong = wrong.includes(choice);
          const isRight = solved && choice === question.answer;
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
              lang={language}
              className={`flex min-h-12 items-center gap-2 rounded-md border-2 px-3 py-2 font-semibold transition-colors duration-150 ${
                compact ? 'tnum justify-center font-serif text-xl' : 'text-left text-[15px] leading-snug'
              } ${look} ${inactive ? 'cursor-default' : ''}`}
            >
              {isRight && <Check className="h-5 w-5 shrink-0" aria-hidden="true" />}
              {isWrong && <X className="h-5 w-5 shrink-0" aria-hidden="true" />}
              <span>{choice}</span>
              {isWrong && <span className="sr-only">(wrong)</span>}
              {isRight && <span className="sr-only">(right)</span>}
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className={`mt-3 min-h-6 font-semibold ${solved ? 'text-ok' : 'text-accent'}`} lang={language}>
        {solved && wrong.length === 0 && (
          <Star className="mr-1.5 inline h-5 w-5 fill-star align-[-3px] text-star" aria-hidden="true" />
        )}
        {feedback}
      </p>
      {solved && question.why && (
        <div className="mt-2 flex gap-2.5 rounded-md border border-star/40 bg-[#fbf3e3] p-3" lang={language}>
          <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-star" aria-hidden="true" />
          <p className="text-[15px] leading-snug text-ink">
            <span className="font-semibold">{t.know} </span>
            {question.why}
          </p>
        </div>
      )}
    </>
  );
}

/**
 * Three questions about the event (what happened, when or where, and which
 * came first or what kind of event). Each right first answer earns a star.
 * Keyed by event, so it starts again when the event changes.
 */
export default function QuizCard({ event, pool }: { event: HistoricalEvent; pool: HistoricalEvent[] }) {
  const language = useTimelineStore((s) => s.language);
  const stars = useTimelineStore((s) => s.stars);
  const addStar = useTimelineStore((s) => s.addStar);
  const bank = useQuizBank();
  const questions = useMemo(
    () => (bank ? makeEventQuiz(event, pool, language, bank[event.id]) : []),
    [bank, event, pool, language]
  );
  const [index, setIndex] = useState(0);
  const [solved, setSolved] = useState(false);
  const [won, setWon] = useState(0);
  const [hadStars] = useState(() => new Set(stars));
  const t = TEXT[language];

  const finished = questions.length > 0 && index >= questions.length;
  const question = questions[index];

  const onSolved = (firstTry: boolean) => {
    setSolved(true);
    if (firstTry) {
      setWon((w) => w + 1);
      addStar(starKey(event, question));
    }
  };

  return (
    <section aria-labelledby="quiz-heading" className="rounded-lg border border-rule bg-paper p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 id="quiz-heading" className="kicker text-ink-faint" lang={language}>
          {t.heading}
        </h3>
        <div className="flex items-center gap-1.5" aria-label={finished ? undefined : t.of(index + 1, questions.length)}>
          {questions.map((q, i) => (
            <span
              key={q.kind}
              aria-hidden="true"
              className={`h-2.5 w-2.5 rounded-full ${i < index || (i === index && solved) ? 'bg-ok' : i === index ? 'bg-ink' : 'bg-rule'}`}
            />
          ))}
        </div>
      </div>

      {bank === null ? (
        <p className="mt-2 text-sm text-ink-muted" lang={language}>
          {t.loading}
        </p>
      ) : finished ? (
        <p className="mt-2 flex items-center gap-2 font-semibold text-ok" aria-live="polite" lang={language}>
          <PartyPopper className="h-5 w-5 shrink-0" aria-hidden="true" />
          {t.done(won, questions.length)}
        </p>
      ) : (
        <>
          <p className="tnum mt-1 text-xs text-ink-muted" lang={language}>
            {t.of(index + 1, questions.length)}
          </p>
          <Question
            key={`${index}-${language}`}
            question={question}
            hadStar={hadStars.has(starKey(event, question))}
            onSolved={onSolved}
          />
          {solved && (
            <button
              type="button"
              onClick={() => {
                setIndex((i) => i + 1);
                setSolved(false);
              }}
              className="mt-1 flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-ink bg-ink px-4 text-sm font-semibold text-paper-raised hover:bg-ink/90"
              lang={language}
            >
              {index + 1 < questions.length ? t.next : language === 'hi' ? 'पूरा करें' : 'Finish'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </>
      )}
    </section>
  );
}
