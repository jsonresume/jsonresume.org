import { Effect } from 'effect';
import { SqlClient } from 'effect/sql';

/** Resume views and downloads (@repo/analytics). */
export const viewMigrations: Record<
  string,
  Effect.Effect<void, unknown, SqlClient.SqlClient>
> = {
  // PDF downloads (/@username.pdf) are counted with the other downloads.
  '29_pdf_downloads': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE app.resume_views DROP CONSTRAINT resume_views_kind_check`;
    yield* sql`
      ALTER TABLE app.resume_views
        ADD CONSTRAINT resume_views_kind_check
          CHECK (kind IN ('page', 'json', 'yaml', 'txt', 'docx', 'pdf'))
    `;
  }),
};
