/**
 * Saves company facts read outside the pipeline, without OpenAI: by agents
 * following the reader's own instructions (@repo/jobs facts.ts) over posts
 * from export-unread-facts.ts. Each argument is a JSON Lines file of
 * {id, ...CompanyFacts}. Every line is decoded before anything is written;
 * facts already stored are kept (a post the pipeline read is not changed).
 *
 *   vite build --ssr scripts/apply-facts.ts --outDir <dir>
 *   node --env-file=<env with DATABASE_URL> <dir>/apply-facts.js a.jsonl …
 *
 * APPLY_DRY_RUN=1 decodes and counts, and writes nothing.
 */
import { NodeRuntime } from '@effect/platform-node';
import { PgLive } from '@repo/database';
import { CompanyFacts, FACTS_VERSION } from '@repo/jobs';
import { Cause, Config, Effect, Exit, Schema } from 'effect';
import { SqlClient } from 'effect/sql';
import { readFileSync } from 'node:fs';

const Line = Schema.Struct({ id: Schema.Number, ...CompanyFacts.fields });
const decodeLine = Schema.decodeUnknownExit(Line);

const main = Effect.gen(function* () {
  const dry = yield* Config.Boolean('APPLY_DRY_RUN').pipe(
    Config.withDefault(false)
  );
  const lines = process.argv
    .slice(2)
    .flatMap((file) => readFileSync(file, 'utf8').split('\n'))
    .filter((line) => line.trim() !== '');
  const good: Array<typeof Line.Type> = [];
  const bad: Array<string> = [];
  lines.forEach((line, i) => {
    let json: unknown;
    try {
      json = JSON.parse(line);
    } catch {
      bad.push(`line ${i + 1}: not JSON`);
      return;
    }
    const result = decodeLine(json);
    if (Exit.isSuccess(result)) good.push(result.value);
    else bad.push(`line ${i + 1}: ${Cause.pretty(result.cause).slice(0, 200)}`);
  });
  for (const b of bad) yield* Effect.logWarning(b);
  const ids = new Set(good.map((l) => l.id));
  yield* Effect.logInfo('facts read', {
    lines: lines.length,
    valid: good.length,
    invalid: bad.length,
    duplicates: good.length - ids.size,
    withSectors: good.filter((l) => l.sectors.length > 0).length,
  });
  if (dry || bad.length > 0) return;
  const sql = yield* SqlClient.SqlClient;
  let saved = 0;
  for (const { id, ...facts } of good) {
    const stored = {
      ...facts,
      sectors: [...new Set(facts.sectors)].slice(0, 3),
    };
    const rows = yield* sql`
      INSERT INTO app.job_facts (job_id, facts, model)
      SELECT ${id}, ${JSON.stringify(stored)}, ${FACTS_VERSION}
      WHERE EXISTS (SELECT 1 FROM app.jobs WHERE id = ${id})
      ON CONFLICT (job_id) DO NOTHING
      RETURNING job_id`;
    saved += rows.length;
  }
  yield* Effect.logInfo('facts saved', { saved, kept: good.length - saved });
});

NodeRuntime.runMain(main.pipe(Effect.provide(PgLive)));
