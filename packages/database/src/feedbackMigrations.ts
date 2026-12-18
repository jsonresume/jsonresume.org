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

  // Answers stored before an account's later face replaced its earlier one
  // (#1210): uncommented, same account, question and source, superseded
  // within a day. One account's 15 sad and 2 okay faces in 71 minutes
  // (2026-12-17) become its last one. Comments are never touched; a run
  // whose last answer was commented later keeps its last uncommented one
  // too (none on production).
  '43_feedback_one_answer': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      DELETE FROM app.feedback old
      WHERE old.user_id IS NOT NULL AND old.comment IS NULL
        AND EXISTS (
          SELECT 1 FROM app.feedback newer
          WHERE newer.comment IS NULL AND newer.user_id = old.user_id
            AND newer.question = old.question AND newer.source = old.source
            AND newer.created_at > old.created_at
            AND newer.created_at < old.created_at + interval '1 day'
        )
    `;
  }),
};
