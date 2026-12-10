import { Accounts, RateLimiter } from '@repo/accounts';
import { JsonResumeApi, sessionCookie } from '@repo/api';
import { Feedback, isAsked } from '@repo/feedback';
import { Effect } from 'effect';
import { HttpApiBuilder } from 'effect/http-api';
import { client, cookie } from './http';

/**
 * The feedback card's answers and comments. Public; a signed-in answer is
 * kept with the account. Only the face and whether there was a comment are
 * logged, never what was written.
 */
export const FeedbackHandlers = HttpApiBuilder.group(
  JsonResumeApi,
  'feedback',
  (handlers) =>
    Effect.gen(function* () {
      const feedback = yield* Feedback;
      const accounts = yield* Accounts;
      const limiter = yield* RateLimiter;
      const userId = Effect.flatMap(cookie(sessionCookie.key), (token) =>
        token
          ? accounts.session(token).pipe(
              Effect.map((u) => u.id),
              Effect.orElseSucceed(() => null)
            )
          : Effect.succeed(null)
      );
      return handlers.handleAll({
        answer: ({ payload }) =>
          Effect.gen(function* () {
            const who = yield* client;
            yield* limiter.hit(`feedback:${who.address}`, 10, 3600);
            // An answer to a question never asked (an old tab, a guess) is
            // let go without an id: there is nothing to add a comment to.
            if (!isAsked(payload.question, new Date())) return { id: '' };
            const id = yield* feedback.answer({
              question: payload.question,
              score: payload.score,
              path: payload.path.split(/[?#]/)[0] ?? null,
              userId: yield* userId,
              source: 'web',
            });
            yield* Effect.logInfo('Feedback received', {
              question: payload.question,
              score: payload.score,
            });
            return { id };
          }),
        comment: ({ payload }) =>
          Effect.gen(function* () {
            const who = yield* client;
            yield* limiter.hit(`feedback-comment:${who.address}`, 10, 3600);
            const saved = yield* feedback.comment(
              payload.id,
              payload.comment,
              payload.reply === true
            );
            if (saved)
              yield* Effect.logInfo('Feedback comment received', {
                reply: payload.reply === true,
              });
            return { saved };
          }),
      });
    })
);
