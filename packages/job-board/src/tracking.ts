import { track, trackLeaving } from '@repo/posthog/browser';
import type { MouseEvent } from 'react';

/** What a job page's links and buttons do, named on each as data-action. */
export const JOB_ACTIONS = [
  'apply',
  'copy-email',
  'hacker-news',
  'tailor',
  'cover-letter',
  'interview',
  'company',
  'job-json',
  'company-json',
  'make-version',
  'open-version',
  'tailor-version',
  'skill-trend',
  'similar',
  'notice-company',
  'notice-similar',
  'notice-board',
] as const;
export type JobAction = (typeof JOB_ACTIONS)[number];

const isAction = (value: string | null | undefined): value is JobAction =>
  (JOB_ACTIONS as ReadonlyArray<string>).includes(value ?? '');

/**
 * A job page's clicks, to see what its visitors do there (about 60 a week
 * opened one, and nothing said whether anyone applied): the action, and
 * whether the post is still on the board. Never the job or the person.
 * By beacon: each of these links leaves the page (#1064).
 */
export const jobPageClicks =
  (closed: boolean) => (event: MouseEvent<HTMLElement>) => {
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLElement>('[data-action]');
    const action = link?.getAttribute('data-action');
    // Signed out, Pathways' asks go by /start to bring a resume first.
    const viaStart = (link?.getAttribute('href') ?? '').startsWith('/start');
    if (isAction(action))
      trackLeaving('job_page_action', { action, closed, via_start: viaStart });
  };

/**
 * What a copied selection holds, by its shape: never the text itself. Only a
 * short selection names an address or link; a paragraph that happens to hold
 * one is "long". Links are checked first (medium.com/@acme isn't an email).
 */
export const copiedKind = (text: string): 'email' | 'link' | 'text' | 'long' =>
  text.length > 100
    ? 'long'
    : /https?:\/\/|www\./i.test(text)
    ? 'link'
    : /\S@\S+\.\S|\S\s*[[(]\s*at\s*[\])]\s*\S/i.test(text)
    ? 'email'
    : 'text';

/**
 * Text copied by hand from a job page. Search visitors who land on an open
 * post mostly leave within seconds (median 6s, 14d to 2026-12-17) with the
 * apply address or link in plain sight: copying it is applying, untracked.
 * The Copy address button writes the clipboard directly, so it isn't counted
 * twice. The kind only, and whether the post is still on the board; an
 * address or link by beacon, as leaving tends to follow (#1064).
 */
export const jobPageCopies = (closed: boolean) => () => {
  const text = window.getSelection()?.toString().trim() ?? '';
  if (!text) return;
  const what = copiedKind(text);
  const send = what === 'email' || what === 'link' ? trackLeaving : track;
  send('job_page_copied', { what, closed });
};
