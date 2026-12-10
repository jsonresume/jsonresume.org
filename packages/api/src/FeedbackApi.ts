import { Schema } from 'effect';
import { HttpApiEndpoint, HttpApiGroup } from 'effect/http-api';
import { TooManyAttempts } from './errors';

/** The three faces: not good, okay, good. */
export const FeedbackScore = Schema.Literals(['sad', 'okay', 'happy']);
export type FeedbackScore = typeof FeedbackScore.Type;

/** What someone wrote after a face: up to 2,000 characters. */
export const FeedbackComment = Schema.String.pipe(
  Schema.check(Schema.isMinLength(1), Schema.isMaxLength(2000))
);

/** A face for the week's question, from the page it was asked on. */
export const FeedbackAnswer = Schema.Struct({
  question: Schema.String.pipe(Schema.check(Schema.isMaxLength(64))),
  score: FeedbackScore,
  /** The path only, no query: where the question was answered. */
  path: Schema.String.pipe(Schema.check(Schema.isMaxLength(200))),
});

export const FeedbackAnswered = Schema.Struct({
  /** Names the answer, to add a comment to it. Kept only by the browser. */
  id: Schema.String,
});

export const FeedbackFollowUp = Schema.Struct({
  id: Schema.String.pipe(Schema.check(Schema.isMaxLength(64))),
  comment: FeedbackComment,
  /** Signed in: the team may email them about it. Off unless ticked. */
  reply: Schema.optional(Schema.Boolean),
});

/**
 * Feedback from the card on the site (@repo/feedback). Public: signed in,
 * the answer is kept with the account. A comment can be added to an answer
 * once, within the hour, by whoever holds its id.
 */
export class FeedbackApi extends HttpApiGroup.make('feedback')
  .add(
    HttpApiEndpoint.post('answer', '/answer', {
      payload: FeedbackAnswer,
      success: FeedbackAnswered,
      error: TooManyAttempts,
    }),
    HttpApiEndpoint.post('comment', '/comment', {
      payload: FeedbackFollowUp,
      success: Schema.Struct({ saved: Schema.Boolean }),
      error: TooManyAttempts,
    })
  )
  .prefix('/feedback') {}
