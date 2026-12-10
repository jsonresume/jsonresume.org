import type { FeedbackScore } from '@repo/api';
import { track } from '@repo/posthog/browser';

/**
 * How often the card is seen, answered, closed and commented on, by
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
  | 'failed';

/** The first part of the path ("jobs", "dashboard"), or "home". */
export const areaOf = (path: string) => path.split('/')[1] || 'home';

export interface CardContext {
  question: string;
  path: string;
  invited: boolean;
}

export const cardEvent = (
  action: CardAction,
  { question, path, invited }: CardContext,
  extra: { score?: FeedbackScore; reply?: boolean } = {}
) =>
  track('feedback_card', {
    action,
    question,
    area: areaOf(path),
    via: invited ? 'link' : 'asked',
    ...extra,
  });
