import { Effect } from 'effect';
import { SqlClient } from 'effect/sql';

/** The jobs pipeline's store (@repo/jobs) after the first. */
export const jobMigrations: Record<
  string,
  Effect.Effect<void, unknown, SqlClient.SqlClient>
> = {
  // Who read a post into `parsed`: the model, rules while the model account
  // refuses work (read again by the model once it works), or by hand
  // (apply-parses.ts). Null for posts parsed before this column.
  '42_jobs_parsed_by': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      ALTER TABLE app.jobs ADD COLUMN parsed_by text
        CHECK (parsed_by IN ('model', 'rules', 'hand'))
    `;
    yield* sql`
      CREATE INDEX jobs_parsed_by_rules ON app.jobs (posted_at)
        WHERE parsed_by = 'rules'
    `;
  }),
};
