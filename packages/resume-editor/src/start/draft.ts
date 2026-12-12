import { Predicate } from 'effect';
import type { Json } from '../values';

/**
 * A resume made on /start before its owner has an account, kept in this
 * browser through sign-up; the editor saves it as the account's first
 * version. A convenience: storage can be unavailable or cleared.
 */
export interface StartDraft {
  resume: Json;
  at: number;
}

const KEY = 'jr-start-draft';

/** Drafts older than this are left, not saved: they may be someone else's. */
const FRESH_MS = 24 * 60 * 60 * 1000;

export function writeStartDraft(resume: Json) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ resume, at: Date.now() }));
  } catch {
    // Storage blocked: sign-up still works, the editor just opens empty.
  }
}

export function readStartDraft(now = Date.now()): StartDraft | undefined {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : undefined;
    if (
      !Predicate.isObject(parsed) ||
      !Predicate.isObject(parsed['resume']) ||
      !Predicate.isNumber(parsed['at']) ||
      now - parsed['at'] > FRESH_MS
    )
      return undefined;
    return { resume: parsed['resume'], at: parsed['at'] };
  } catch {
    return undefined;
  }
}

export function clearStartDraft() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}

/**
 * How the editor opens a draft from /start. `?start=1` (Save it, then
 * sign-up) saves it into an empty account, or opens it for review over
 * a saved resume. Without it the draft is still opened, unsaved, when the
 * account has nothing: one person who made a resume there left sign-up,
 * came back by Sign in, and found the editor empty.
 */
export const startOpening = (
  asked: boolean,
  hasSaved: boolean,
  draft: StartDraft | undefined
): { resume: Json; mode: 'save' | 'review' | 'found' } | undefined =>
  draft === undefined
    ? undefined
    : asked
    ? { resume: draft.resume, mode: hasSaved ? 'review' : 'save' }
    : hasSaved
    ? undefined
    : { resume: draft.resume, mode: 'found' };

/**
 * Opening the resume they uploaded on /start but never saved, kept by the
 * server: 11 of 65 people who uploaded signed in in 30 days to 2026-12-11
 * never saved, and their browser's copy is gone after a day.
 */
export const uploadNotice = (at: string) =>
  `The resume you uploaded on ${new Date(at).toLocaleDateString('en', {
    month: 'long',
    day: 'numeric',
  })} is open, as we read it. Check it, then Save to put it on your page.`;
