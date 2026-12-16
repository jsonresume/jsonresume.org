import { Effect, Option, Ref } from 'effect';
import { accountProblem, JobParser } from './parser';
import { readPost } from './rules/index';
import { JobStore } from './store';

type Count = (key: string, n?: number) => Effect.Effect<void>;

interface ParseRow {
  id: number;
  html: string;
  parsed_by: string | null;
  parsed?: unknown;
}

/**
 * JSON with object keys in order (Postgres keeps jsonb keys its own way),
 * without the NULs saveParsed drops.
 */
const canonical = (value: unknown): string =>
  (
    JSON.stringify(value, (_key, v: unknown) =>
      v !== null && typeof v === 'object' && !Array.isArray(v)
        ? Object.fromEntries(
            Object.entries(v).sort(([a], [b]) => a.localeCompare(b, 'en'))
          )
        : v
    ) ?? ''
  ).replace(/\\u0000/g, '');

/**
 * Parses posts with the model. Once the model account refuses (credit,
 * quota, key) the rest of the run reads new posts by rules (rules/index.ts:
 * the header, places, pay and skill names) instead of asking again, so
 * they reach the board and matching the same day; posts read by rules are
 * read again by the model once it works, and by newer rules meanwhile. Refused posts count as
 * modelRefused, which the uptime check alerts on.
 */
export const parsePosts = (
  rows: ReadonlyArray<ParseRow>,
  concurrency: number,
  count: Count
) =>
  Effect.gen(function* () {
    const store = yield* JobStore;
    const parser = yield* JobParser;
    const refused = yield* Ref.make(false);

    const byRules = ({ id, html, parsed_by, parsed }: ParseRow) =>
      Effect.gen(function* () {
        yield* count('modelRefused');
        const posting = readPost(html);
        // Read by rules before: saved again only if the rules have changed
        // since ("Face" from "a face and a voice" until #1194).
        const same =
          parsed_by === 'rules' &&
          Option.isSome(posting) &&
          canonical(posting.value) === canonical(parsed);
        // Rules don't mark a post "not a job": that is left to the model.
        if (Option.isSome(posting) && !same) {
          yield* store.saveParsed(id, posting.value, 'rules');
          yield* count('parsedByRules');
        }
      });

    const byModel = (row: ParseRow) =>
      parser.parse(row.html).pipe(
        Effect.flatMap(
          Option.match({
            onSome: (posting) =>
              store
                .saveParsed(row.id, posting)
                .pipe(Effect.andThen(count('parsed'))),
            onNone: () =>
              store.notAJob(row.id).pipe(Effect.andThen(count('notJobs'))),
          })
        ),
        Effect.catchTag('ParseFailed', (e) =>
          accountProblem(e.message)
            ? Ref.set(refused, true).pipe(Effect.andThen(byRules(row)))
            : store
                .parseFailed(row.id, e.message)
                .pipe(
                  Effect.andThen(count('parseFailed')),
                  Effect.andThen(
                    Effect.logWarning(`job ${row.id}: ${e.message}`)
                  )
                )
        )
      );

    yield* Effect.forEach(
      rows,
      (row) =>
        Ref.get(refused).pipe(
          Effect.flatMap((off) => (off ? byRules(row) : byModel(row)))
        ),
      { concurrency, discard: true }
    );
  });
