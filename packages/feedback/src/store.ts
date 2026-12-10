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
        (question, score, path, user_id, source, comment, commented_at)
      VALUES (
        ${input.question}, ${input.score}, ${input.path}, ${input.userId},
        ${input.source}, ${input.comment ?? null},
        CASE WHEN ${
          input.comment ?? null
        }::text IS NULL THEN NULL ELSE now() END
      )
      RETURNING id
    `.pipe(
      Effect.flatMap(Schema.decodeUnknownEffect(Id)),
      Effect.map((rows) => rows[0]?.id ?? ''),
      Effect.orDie
    );

  /** Adds the comment to a fresh answer without one; false otherwise. */
  const comment = (id: string, text: string) =>
    UUID.test(id)
      ? sql`
          UPDATE app.feedback SET comment = ${text}, commented_at = now()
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
