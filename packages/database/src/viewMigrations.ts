import { Effect } from 'effect';
import { SqlClient } from 'effect/sql';

/** Resume views and downloads (@repo/analytics), and the reports about them. */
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

  // The first monthly report (2026-12-01 09:10 UTC) sent 59 in 4s; Resend
  // refused 20 for its rate limit, after they were marked sent. Unmark them
  // so the report job sends them again (the mailer now paces itself).
  '30_resend_refused_reports': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const refused = [
      '01253ef8-4174-4ce7-b202-ef8f671c162c',
      '0d74f861-d895-44a9-8001-85c36e01c347',
      '11870695-c8ba-4b8f-822b-1a3baaf51883',
      '22ea3cd5-0b83-45ac-a044-327d208bde94',
      '33ef6008-08e1-4bf1-b336-833f78a29e7c',
      '3c91dd03-cdf7-4919-8fbc-9061443e7d0c',
      '41d15d47-c668-43d6-95fa-679dd1a5c773',
      '51ad846a-ff69-453b-82a4-740ec43ed7c2',
      '64dcf435-592f-4fd9-a550-5f0c21f76e3e',
      '7eac11b6-3af6-440f-bac7-c69ef23cef11',
      '856a574e-5610-46b4-b36d-3f85d3859205',
      '969bb82d-8785-48b1-aa35-f21dc64973b9',
      'a106d493-cc78-46bc-b237-d4613917eb81',
      'abd7d978-48c9-45f8-87d2-b03fb101271d',
      'aeab8c9b-ce44-4d5a-983d-f4b31114849b',
      'ca20fa55-eb3c-496b-81da-1bb01a7bb990',
      'cc5c1d8d-bafa-4521-a2d0-0ccfedb7b85c',
      'cc8b5ca1-a9d9-4857-9d29-04d1f08a507e',
      'd4114948-ff54-45ef-b6f1-0d87b56b3049',
      'ef18cca9-9bba-4c85-946b-1b480d68c247',
    ];
    yield* sql`
      DELETE FROM app.account_emails
      WHERE kind = 'report:2026-12' AND user_id IN ${sql.in(refused)}
    `;
  }),

  // Markdown reads (/@username.md) are counted with the other downloads.
  '31_markdown_reads': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE app.resume_views DROP CONSTRAINT resume_views_kind_check`;
    yield* sql`
      ALTER TABLE app.resume_views
        ADD CONSTRAINT resume_views_kind_check
          CHECK (kind IN ('page', 'json', 'yaml', 'txt', 'md', 'docx', 'pdf'))
    `;
  }),

  // How fast a page painted, so slow themes can be found (first contentful
  // paint in ms, from the page's own ping; null when it opened hidden).
  '38_view_paint': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE app.resume_views ADD COLUMN IF NOT EXISTS paint_ms integer`;
  }),
  // Views of names no profile holds: left by the purge of unconfirmed
  // accounts, which kept them until #1119. Nobody sees them, but whoever
  // takes the name next would.
  '41_orphan_views': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      DELETE FROM app.resume_views v
      WHERE NOT EXISTS (SELECT 1 FROM app.profiles p WHERE p.username = v.username)
    `;
  }),
};
