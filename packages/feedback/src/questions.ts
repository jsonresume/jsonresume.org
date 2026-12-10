import type { FeedbackScore } from '@repo/api';

/**
 * What the feedback card asks, by week: the latest question whose `from`
 * has come. Change it with a pull request, adding an entry with a new id
 * and a Monday `from`. Ids are kept with every answer, so never rename or
 * reuse one. Kept free of Effect: the gate that reads it loads on every
 * page.
 */
export interface FeedbackQuestion {
  /** Kept with each answer. */
  readonly id: string;
  /** The first day it is asked, YYYY-MM-DD (UTC). */
  readonly from: string;
  readonly text: string;
  /** The optional second step, after each face. */
  readonly ask: Readonly<Record<FeedbackScore, string>>;
}

export const QUESTIONS: ReadonlyArray<FeedbackQuestion> = [
  {
    id: '2026-12-working',
    from: '2026-12-10',
    text: 'How is jsonresume.org working for you?',
    ask: {
      sad: 'What got in your way?',
      okay: 'What would make it better?',
      happy: 'What do you use it for most?',
    },
  },
];

/** The question being asked on a date, if any has started. */
export const questionOn = (
  date: Date,
  questions: ReadonlyArray<FeedbackQuestion> = QUESTIONS
): FeedbackQuestion | undefined => {
  const day = date.toISOString().slice(0, 10);
  return questions
    .filter((q) => q.from <= day)
    .reduce<FeedbackQuestion | undefined>(
      (latest, q) => (latest && latest.from > q.from ? latest : q),
      undefined
    );
};

/** A question that has been asked: answers name one of these. */
export const isAsked = (id: string, now: Date): boolean => {
  const day = now.toISOString().slice(0, 10);
  return QUESTIONS.some((q) => q.id === id && q.from <= day);
};
