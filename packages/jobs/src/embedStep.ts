import { Effect, Option } from 'effect';
import { Embedder } from './embedder';
import { accountProblem } from './parser';
import { decodePosting, embeddingText, type Posting } from './posting';
import { JobStore } from './store';
import { toBytes } from './vectors';

const EMBED_BATCH = 50;

type Count = (key: string, n?: number) => Effect.Effect<void>;

/**
 * Gives every parsed job since `since` its vector, a batch at a time. When
 * the model account refuses (credit, quota, key) the jobs left are counted
 * as modelRefused and wait for the next run, and the run goes on: a refusal
 * here failed every run from 2026-12-13, so the jobs check would have
 * alerted on the pipeline when the model account was the cause.
 */
export const embedPending = (since: Date, count: Count) =>
  Effect.gen(function* () {
    const store = yield* JobStore;
    const embedder = yield* Embedder;
    const batch = Effect.gen(function* () {
      const rows = yield* store.toEmbed(EMBED_BATCH, since);
      const valid = rows.flatMap((row) =>
        Option.match(decodePosting(row.parsed), {
          onNone: () => [],
          onSome: (posting: Posting) => [{ id: row.id, posting }],
        })
      );
      const vectors = yield* embedder
        .embedMany(valid.map((v) => embeddingText(v.posting)))
        .pipe(
          Effect.map(Option.some),
          Effect.catchTag('EmbedFailed', (e) =>
            accountProblem(e.message)
              ? count('modelRefused', valid.length).pipe(
                  Effect.as(Option.none())
                )
              : Effect.fail(e)
          )
        );
      if (Option.isNone(vectors)) return false;
      yield* Effect.forEach(
        valid,
        (v, i) => {
          const vector = vectors.value[i];
          return vector
            ? store.saveEmbedding(v.id, toBytes(vector))
            : Effect.void;
        },
        { discard: true }
      );
      yield* count('embedded', valid.length);
      // Rows that aren't Postings can't be embedded: stop rather than loop.
      return rows.length === EMBED_BATCH && valid.length > 0;
    });
    while (yield* batch) {
      // until every parsed job has a vector
    }
  });
