import type { FeedbackScore } from '@repo/api';
import { track } from '@repo/posthog/browser';

/**
 * How often the card is seen, answered, closed, commented on or left
 * unanswered (and after how long), by
 * question, face and site area, and whether we asked or the person opened
 * it from a Feedback link: is it asking too often, or in the wrong place?
 * What people write goes only to our database (app.feedback), never here.
 */
export type CardAction =
  | 'shown'
  | 'answered'
  | 'closed'
  | 'commented'
  | 'skipped'
  | 'failed'
  /** Still unanswered when the page closed or a task put it away. */
  | 'left';

/** The first part of the path ("jobs", "dashboard"), or "home". */
export const areaOf = (path: string) => path.split('/')[1] || 'home';

export interface CardContext {
  question: string;
  path: string;
  invited: boolean;
  /** Shown again after a task put it away. */
  again?: boolean;
}

export const cardEvent = (
  action: CardAction,
  { question, path, invited, again = false }: CardContext,
  extra: {
    score?: FeedbackScore;
    reply?: boolean;
    /** For left: how long it was on screen, and whether the page closed. */
    seconds?: number;
    to?: 'page' | 'task';
  } = {},
  /** By beacon, for left as the page closes. */
  send = track
) =>
  send('feedback_card', {
    action,
    question,
    area: areaOf(path),
    via: invited ? 'link' : 'asked',
    again,
    ...extra,
  });
