import { pathwaysAskFrom, type PathwaysAsk } from '@repo/api/pathways';
import { Predicate } from 'effect';

/**
 * A question for Pathways brought to /start from a job page (?do=tailor&
 * job=123), kept in this browser until the resume is saved, when the
 * editor offers to ask it. Only the action and the ids, read back through
 * pathwaysAskFrom, so nothing else can be asked. A convenience: storage
 * can be unavailable or cleared.
 */
const KEY = 'jr-start-ask';
const FRESH_MS = 24 * 60 * 60 * 1000;

/** The ask in /start's address, when it is one of Pathways' own. */
export const askInUrl = (search: string) =>
  pathwaysAskFrom(new URLSearchParams(search));

export function keepStartAsk(ask: PathwaysAsk) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...ask, at: Date.now() }));
  } catch {
    // Storage blocked: the resume still saves, the question just isn't offered.
  }
}

export function readStartAsk(now = Date.now()): PathwaysAsk | undefined {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : undefined;
    if (!Predicate.isObject(parsed) || !Predicate.isNumber(parsed['at']))
      return undefined;
    if (now - parsed['at'] > FRESH_MS) return undefined;
    const text = (key: string) => {
      const value = parsed[key];
      return Predicate.isString(value) ? value : null;
    };
    return pathwaysAskFrom({ get: text });
  } catch {
    return undefined;
  }
}

export function clearStartAsk() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}

/** What happens to it, in a few words: "tailor your resume to the job". */
export const askLabel = (ask: PathwaysAsk) =>
  ask.do === 'cover-letter'
    ? 'write a cover letter for the job'
    : ask.do === 'interview'
    ? 'practise the interview for the job'
    : 'tailor your resume to the job';
