/**
 * Saves job posts parsed outside the pipeline, without OpenAI: by hand or
 * by agents following the parser's own instructions (@repo/jobs parser.ts).
 * Each argument is a JSON Lines file of {id, hiring, ...Posting}. A line
 * is decoded with Posting before anything is written; hiring: false marks
 * the post as not a job. Writes through JobStore, as the pipeline does.
 *
 *   vite build --ssr scripts/apply-parses.ts --outDir <dir>
 *   node --env-file=<env with DATABASE_URL> <dir>/apply-parses.js a.jsonl …
 *
 * APPLY_DRY_RUN=1 decodes and counts, and writes nothing: it needs no
 * DATABASE_URL, so agents' files can be checked before any write.
 */
import { NodeRuntime } from '@effect/platform-node';
import { PgLive } from '@repo/database';
import { JobStore, Posting } from '@repo/jobs';
import { Cause, Config, Effect, Exit, Schema } from 'effect';
import { readFileSync } from 'node:fs';

const Line = Schema.Struct({
  id: Schema.Number,
  hiring: Schema.Boolean,
  ...Posting.fields,
});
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
  yield* Effect.logInfo('parses read', {
    lines: lines.length,
    valid: good.length,
    invalid: bad.length,
    duplicates: good.length - ids.size,
    notJobs: good.filter((l) => !l.hiring).length,
  });
  if (dry || bad.length > 0) return;
  // The database only now: a dry run checks agents' files without one.
  yield* save(good).pipe(
    Effect.provide(JobStore.layer),
    Effect.provide(PgLive)
  );
});

const save = (good: ReadonlyArray<typeof Line.Type>) =>
  Effect.gen(function* () {
    const store = yield* JobStore;
    for (const { id, hiring, ...posting } of good) {
      yield* hiring ? store.saveParsed(id, posting, 'hand') : store.notAJob(id);
    }
    yield* Effect.logInfo('parses saved', { saved: good.length });
  });

NodeRuntime.runMain(main);
