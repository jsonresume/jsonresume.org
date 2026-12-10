import { FeedbackComment, FeedbackScore } from '@repo/api';
import { Feedback, questionOn } from '@repo/feedback';
import { Effect, Schema } from 'effect';
import { Tool, Toolkit } from 'effect/ai';
import { caller, describe, failing, failWith, hints } from './context';
import { optional } from './params';

const Question = Schema.Struct({
  id: Schema.String,
  text: Schema.String,
  scores: Schema.Array(FeedbackScore),
  followUp: Schema.Struct({
    sad: Schema.String,
    okay: Schema.String,
    happy: Schema.String,
  }),
});

const asked = Effect.sync(() => questionOn(new Date())).pipe(
  Effect.flatMap((q) =>
    q ? Effect.succeed(q) : Effect.fail(failWith('No question is being asked'))
  )
);

export const FeedbackToolkit = Toolkit.make(
  Tool.make('get_feedback_question', {
    description: describe('get_feedback_question'),
    success: Question,
    ...failing,
  }).annotateMerge(hints('get_feedback_question')),
  Tool.make('send_feedback', {
    description: describe('send_feedback'),
    parameters: Schema.Struct({
      score: FeedbackScore.annotate({
        description: 'sad (not good), okay or happy (good)',
      }),
      comment: optional(
        FeedbackComment,
        'What the person said, in their words (up to 2,000 characters)'
      ),
      may_reply: optional(
        Schema.Boolean,
        'true only if the person agreed the team may email them about it'
      ),
    }),
    success: Schema.Struct({ question: Schema.String, saved: Schema.Boolean }),
    ...failing,
  }).annotateMerge(hints('send_feedback'))
);

/** Needs Feedback. */
export const FeedbackHandlers = FeedbackToolkit.toLayer(
  Effect.gen(function* () {
    const feedback = yield* Feedback;
    return {
      get_feedback_question: () =>
        Effect.map(asked, (q) => ({
          id: q.id,
          text: q.text,
          scores: ['sad', 'okay', 'happy'] as const,
          followUp: q.ask,
        })),
      send_feedback: ({ score, comment, may_reply }) =>
        Effect.gen(function* () {
          const user = yield* caller;
          const q = yield* asked;
          yield* feedback.answer({
            question: q.id,
            score,
            path: null,
            userId: user.id,
            source: 'mcp',
            comment,
            reply: may_reply === true,
          });
          return { question: q.id, saved: true };
        }),
    };
  })
);
