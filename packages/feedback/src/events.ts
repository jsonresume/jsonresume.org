import type { FeedbackScore } from '@repo/api';
import { track } from '@repo/posthog/browser';

/**
 * How often the card is seen, answered, closed and commented on, by
 * question, face and site area: is it asking too often, or in the wrong
 * place? What people write goes only to our database (app.feedback),
 * never here.
 */
export type CardAction =
  | 'shown'
  | 'answered'
  | 'closed'
  | 'commented'
  | 'skipped'
  | 'failed';

/** The first part of the path ("jobs", "dashboard"), or "home". */
export const areaOf = (path: string) => path.split('/')[1] || 'home';

export const cardEvent = (
  action: CardAction,
  question: string,
  path: string,
  score?: FeedbackScore
) =>
  track('feedback_card', {
    action,
    question,
    area: areaOf(path),
    ...(score ? { score } : {}),
  });
