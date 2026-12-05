/**
 * Writes the posts of some threads that have no company facts as JSON
 * Lines of {id, text}, for agents to read without OpenAI (the pipeline
 * only reads facts for open posts). Their answers are saved with
 * apply-facts.ts. Reads through a read-only connection, checked first.
 *
 *   vite build --ssr scripts/export-unread-facts.ts --outDir <dir>
 *   node --env-file=<env with DATABASE_URL> <dir>/export-unread-facts.js \
 *     <out.jsonl> 2025-10 2025-11 …
 *
 * Months are threads' months, as /jobs/trends counts them; only posts
 * parsed by the current parser are written, as the trends read only those.
 */
import { NodeRuntime } from '@effect/platform-node';
import { ensureReadOnly, pgReadOnly } from '@repo/database';
import { CURRENT_PARSER } from '@repo/hiring-trends';
import { postText } from '@repo/jobs';
import { Config, Effect, Layer, Schema } from 'effect';
import { SqlClient } from 'effect/sql';
import { writeFileSync } from 'node:fs';

/** As the facts reader sends them. */
const POST_CHARS = 2000;

const Row = Schema.Struct({ id: Schema.Number, html: Schema.String });

const main = Effect.gen(function* () {
  yield* ensureReadOnly;
  const [out, ...months] = process.argv.slice(2);
  if (!out || months.length === 0)
    return yield* Effect.die('usage: <out.jsonl> <YYYY-MM>…');
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql`
    WITH t AS (
      SELECT thread_id, min(posted_at) AS opened FROM app.jobs GROUP BY thread_id
    )
    SELECT j.id::float8 AS id, j.html
    FROM app.jobs j JOIN t USING (thread_id)
    WHERE j.parsed IS NOT NULL AND j.parsed_at >= ${CURRENT_PARSER}
      AND to_char(t.opened AT TIME ZONE 'UTC', 'YYYY-MM') IN ${sql.in(months)}
      AND NOT EXISTS (SELECT 1 FROM app.job_facts f WHERE f.job_id = j.id)
    ORDER BY j.id`.pipe(
    Effect.flatMap(Schema.decodeUnknownEffect(Schema.Array(Row)))
  );
  writeFileSync(
    out,
    rows
      .map((r) =>
        JSON.stringify({
          id: r.id,
          text: postText(r.html).slice(0, POST_CHARS),
        })
      )
      .join('\n') + '\n'
  );
  yield* Effect.logInfo('posts written', { posts: rows.length, out });
});

NodeRuntime.runMain(
  main.pipe(
    Effect.provide(
      Layer.unwrap(Effect.map(Config.Redacted('DATABASE_URL'), pgReadOnly))
    )
  )
);
