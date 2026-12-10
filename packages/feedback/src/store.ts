import type { FeedbackScore } from '@repo/api';
import { Context, Effect, Layer, Schema } from 'effect';
import { SqlClient } from 'effect/sql';

export interface FeedbackInput {
  readonly question: string;
  readonly score: FeedbackScore;
  readonly path: string | null;
  readonly userId: string | null;
  readonly source: 'web' | 'mcp';
  readonly comment?: string | undefined;
  /** The team may email the account about it (signed-in answers only). */
  readonly reply?: boolean | undefined;
}

const Id = Schema.Array(Schema.Struct({ id: Schema.String }));
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Feedback answers (app.feedback): a face for the week's question, the
 * page, the account when signed in, and an optional comment, added with
 * the answer (agents) or once within the hour after it (the card).
 */
export class Feedback extends Context.Service<
  Feedback,
  Effect.Success<typeof make>
>()('@repo/feedback/Feedback') {
  static readonly layer = Layer.effect(
    Feedback,
    Effect.suspend(() => make)
  );
}

const make = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  /** Keeps an answer; its id lets the same browser add a comment. */
  const answer = (input: FeedbackInput) =>
    sql`
      INSERT INTO app.feedback
        (question, score, path, user_id, source, comment, commented_at,
         reply_ok)
      VALUES (
        ${input.question}, ${input.score}, ${input.path}, ${input.userId},
        ${input.source}, ${input.comment ?? null},
        CASE WHEN ${
          input.comment ?? null
        }::text IS NULL THEN NULL ELSE now() END,
        ${input.reply === true && input.userId !== null}
      )
      RETURNING id
    `.pipe(
      Effect.flatMap(Schema.decodeUnknownEffect(Id)),
      Effect.map((rows) => rows[0]?.id ?? ''),
      Effect.orDie
    );

  /**
   * Adds the comment to a fresh answer without one; false otherwise. Leave
   * to reply counts only on an answer kept with an account.
   */
  const comment = (id: string, text: string, reply = false) =>
    UUID.test(id)
      ? sql`
          UPDATE app.feedback SET comment = ${text}, commented_at = now(),
            reply_ok = ${reply} AND user_id IS NOT NULL
          WHERE id = ${id} AND comment IS NULL
            AND created_at > now() - interval '1 hour'
          RETURNING id
        `.pipe(
          Effect.map((rows) => rows.length > 0),
          Effect.orDie
        )
      : Effect.succeed(false);

  return { answer, comment };
});
