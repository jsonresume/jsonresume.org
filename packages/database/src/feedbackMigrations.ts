import { Effect } from 'effect';
import { SqlClient } from 'effect/sql';

/** Feedback from the site's card and from agents (@repo/feedback). */
export const feedbackMigrations: Record<
  string,
  Effect.Effect<void, unknown, SqlClient.SqlClient>
> = {
  // One row per answer: the week's question, a face, an optional comment.
  // Deleting the account deletes what it wrote.
  '36_feedback': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      CREATE TABLE app.feedback (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        question text NOT NULL,
        score text NOT NULL CHECK (score IN ('sad', 'okay', 'happy')),
        comment text CHECK (char_length(comment) <= 2000),
        path text,
        source text NOT NULL CHECK (source IN ('web', 'mcp')),
        user_id uuid REFERENCES app.users (id) ON DELETE CASCADE,
        created_at timestamptz NOT NULL DEFAULT now(),
        commented_at timestamptz
      )
    `;
    yield* sql`CREATE INDEX feedback_question ON app.feedback (question, created_at)`;
  }),

  // Leave to email the person about what they wrote, ticked by them (signed
  // in only): the team replies by hand.
  '37_feedback_reply': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      ALTER TABLE app.feedback ADD COLUMN reply_ok boolean NOT NULL DEFAULT false
    `;
  }),
};
