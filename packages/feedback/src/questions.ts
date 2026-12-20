import type { FeedbackScore } from '@repo/api';

/**
 * What the feedback card asks, by week: on a page, the latest started
 * question aimed at it (`where`), or else the latest general one. Change it
 * with a pull request, adding an entry with a new id and a Monday `from`.
 * Ids are kept with every answer, so never rename or reuse one. Kept free
 * of Effect: the gate that reads it loads on every page.
 */
export interface FeedbackQuestion {
  /** Kept with each answer. */
  readonly id: string;
  /** The first day it is asked, YYYY-MM-DD (UTC). */
  readonly from: string;
  readonly text: string;
  /** The optional second step, after each face. */
  readonly ask: Readonly<Record<FeedbackScore, string>>;
  /**
   * Asked only on these paths and below ("/jobs" is /jobs/123 too), in
   * place of the general question there. Without it: everywhere else.
   */
  readonly where?: ReadonlyArray<string>;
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
  {
    // Job matches people act on (goal M11): asked where the jobs are.
    id: '2026-12-jobs-fit',
    from: '2026-12-14',
    text: 'How well do these jobs fit you?',
    ask: {
      sad: 'What’s wrong with them?',
      okay: 'What would make them fit better?',
      happy: 'What makes them a good fit?',
    },
    where: ['/jobs', '/dashboard/jobs'],
  },
  {
    // Everyone who wants a resume leaves with one live (goals L1, M1): nearly
    // half of email sign-ups had no job on their page after a week (12-19).
    id: '2026-12-making',
    from: '2026-12-21',
    text: 'How easy is it to make your resume here?',
    ask: {
      sad: 'Where did you get stuck?',
      okay: 'What would make it easier?',
      happy: 'What helped most?',
    },
  },
];

const importRead = (id: string): FeedbackQuestion => ({
  id,
  from: '2026-12-20',
  text: 'Did we read your resume right?',
  ask: {
    sad: 'What did we get wrong?',
    okay: 'What did we miss or get wrong?',
    happy: 'Anything we could read better?',
  },
});

/** After an import on /start, by who read it: rules or the model. */
export const IMPORT_READ = {
  rules: importRead('start-import-rules'),
  ai: importRead('start-import-ai'),
};

/**
 * Questions asked in a page's flow (`@repo/feedback/inline`), never by the
 * card. Listed here so their answers are kept: the server lets go of any
 * question it doesn't know, as it did the first import answers (12-20).
 */
export const INLINE_QUESTIONS: ReadonlyArray<FeedbackQuestion> = [
  IMPORT_READ.rules,
  IMPORT_READ.ai,
];

const under = (path: string, prefix: string) =>
  path === prefix || path.startsWith(`${prefix}/`);

/**
 * The question asked on a date and page: the latest started one aimed at
 * the page, else the latest general one; none before the first starts.
 */
export const questionOn = (
  date: Date,
  path = '',
  questions: ReadonlyArray<FeedbackQuestion> = QUESTIONS
): FeedbackQuestion | undefined => {
  const day = date.toISOString().slice(0, 10);
  const latest = (list: ReadonlyArray<FeedbackQuestion>) =>
    list.reduce<FeedbackQuestion | undefined>(
      (best, q) => (best && best.from > q.from ? best : q),
      undefined
    );
  const started = questions.filter((q) => q.from <= day);
  return (
    latest(started.filter((q) => q.where?.some((w) => under(path, w)))) ??
    latest(started.filter((q) => q.where === undefined))
  );
};

/** A question that has been asked: answers name one of these. */
export const isAsked = (id: string, now: Date): boolean => {
  const day = now.toISOString().slice(0, 10);
  return [...QUESTIONS, ...INLINE_QUESTIONS].some(
    (q) => q.id === id && q.from <= day
  );
};
