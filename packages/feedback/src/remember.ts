import type { FeedbackQuestion } from './questions';

/**
 * When the feedback card may ask, remembered in this browser only (no
 * account, nothing sent): pages seen, when it last showed, the questions
 * answered or closed, and a quiet month after closing one. It never asks
 * on someone's first pages, on resume pages, or in the middle of a task.
 */
export interface Remembered {
  /** Site pages seen in this browser, counted up to PAGES_FIRST. */
  readonly views: number;
  /** When the card last showed (ms). */
  readonly shownAt?: number;
  /** Question ids answered or closed: never asked again. */
  readonly done: ReadonlyArray<string>;
  /** Closed with ✕: nothing asked before this (ms). */
  readonly quietUntil?: number;
}

const KEY = 'jr:feedback';
const DAY = 86_400_000;

/** Pages seen before the card may ask: never on arrival. */
export const PAGES_FIRST = 3;
/** Time on the page before it asks, so it never interrupts a click. */
export const DWELL_MS = 20_000;
/** At least this long between two showings, answered or not. */
export const GAP_MS = 14 * DAY;
/** After ✕: no question for a month. */
export const QUIET_MS = 30 * DAY;

/**
 * Where it never asks: resume pages (nothing of ours goes on them),
 * signing in and up, starting or editing a resume, a conversation with
 * Pathways' copilot (its message box sits where the card would), links
 * from emails, and the registry page (mostly an uptime monitor).
 */
const QUIET_PATHS = [
  '/@',
  '/start',
  '/signin',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/oauth',
  '/emails',
  '/jobs/email',
  '/dashboard/editor',
  '/dashboard/pathways',
  '/registry',
  '/_card',
];

export const quietOn = (path: string): boolean =>
  QUIET_PATHS.some((p) => path === p || path.startsWith(p));

const EMPTY: Remembered = { views: 0, done: [] };

const number = (v: unknown) =>
  typeof v === 'number' && Number.isFinite(v) ? v : undefined;

/** What this browser remembers; nothing if storage is off or unreadable. */
export const recall = (): Remembered => {
  try {
    const raw: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? 'null');
    if (typeof raw !== 'object' || raw === null) return EMPTY;
    const r = raw as Record<string, unknown>;
    const shownAt = number(r['shownAt']);
    const quietUntil = number(r['quietUntil']);
    return {
      views: number(r['views']) ?? 0,
      done: Array.isArray(r['done'])
        ? r['done'].filter((d): d is string => typeof d === 'string')
        : [],
      ...(shownAt === undefined ? {} : { shownAt }),
      ...(quietUntil === undefined ? {} : { quietUntil }),
    };
  } catch {
    return EMPTY;
  }
};

export const remember = (change: (r: Remembered) => Remembered): void => {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(change(recall())));
  } catch {
    // Private mode or storage off: it may ask again, at most once a page.
  }
};

/** One more page seen (counting stops once it no longer matters). */
export const seen = (r: Remembered): Remembered => ({
  ...r,
  views: Math.min(PAGES_FIRST, r.views + 1),
});

/** Answered, or closed: this question is never asked again. */
export const finished = (
  r: Remembered,
  id: string,
  closed: boolean,
  now: number
): Remembered => ({
  ...r,
  done: [...r.done.filter((d) => d !== id), id].slice(-20),
  ...(closed ? { quietUntil: now + QUIET_MS } : {}),
});

/** Whether the card may ask this question here, now. */
export const due = (
  r: Remembered,
  question: FeedbackQuestion | undefined,
  path: string,
  now: number
): question is FeedbackQuestion =>
  question !== undefined &&
  !quietOn(path) &&
  r.views >= PAGES_FIRST &&
  !r.done.includes(question.id) &&
  (r.quietUntil ?? 0) <= now &&
  (r.shownAt === undefined || now - r.shownAt >= GAP_MS);
