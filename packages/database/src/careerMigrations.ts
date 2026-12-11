import { Effect } from 'effect';
import { SqlClient } from 'effect/sql';

/** The career graph's stores (@repo/careers). */
export const careerMigrations: Record<
  string,
  Effect.Effect<void, unknown, SqlClient.SqlClient>
> = {
  // A resume's reading (and the quotes in its evidence) is kept by a hash of
  // the resume, not by account: it goes 60 days after it was last used, so a
  // deleted account's or an old version's readings don't stay for good.
  '40_insights_used_at': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      ALTER TABLE app.resume_insights
      ADD COLUMN used_at timestamptz NOT NULL DEFAULT now()
    `;
    yield* sql`CREATE INDEX resume_insights_used_at ON app.resume_insights (used_at)`;
  }),
};
