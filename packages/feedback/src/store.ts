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

  /**
   * Keeps an answer; its id lets the same browser add a comment. An
   * account's answer without a comment replaces its own uncommented one to
   * the same question from the same place (card or agent) within a day, as
   * a change of mind: one account sent 15 in 50 minutes (2026-12-17), each
   * a new row. Comments and answers on other days are never lost.
   */
  const answer = (input: FeedbackInput) => {
    const comment = input.comment ?? null;
    const reply = input.reply === true && input.userId !== null;
    return sql`
      WITH prior AS (
        SELECT id FROM app.feedback
        WHERE ${input.userId}::uuid IS NOT NULL AND ${comment}::text IS NULL
          AND user_id = ${input.userId}::uuid AND question = ${input.question}
          AND source = ${input.source} AND comment IS NULL
          AND created_at > now() - interval '1 day'
        ORDER BY created_at DESC LIMIT 1
        FOR UPDATE
      ), changed AS (
        UPDATE app.feedback f
        SET score = ${input.score}, path = ${input.path},
          source = ${input.source}, reply_ok = ${reply}, created_at = now()
        FROM prior WHERE f.id = prior.id
        RETURNING f.id
      ), added AS (
        INSERT INTO app.feedback
          (question, score, path, user_id, source, comment, commented_at,
           reply_ok)
        SELECT ${input.question}, ${input.score}, ${input.path},
          ${input.userId}::uuid, ${input.source}, ${comment},
          CASE WHEN ${comment}::text IS NULL THEN NULL ELSE now() END,
          ${reply}
        WHERE NOT EXISTS (SELECT 1 FROM changed)
        RETURNING id
      )
      SELECT id::text AS id FROM changed
      UNION ALL SELECT id::text AS id FROM added
    `.pipe(
      Effect.flatMap(Schema.decodeUnknownEffect(Id)),
      Effect.map((rows) => rows[0]?.id ?? ''),
      Effect.orDie
    );
  };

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
