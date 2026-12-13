import type { JobSummary } from '@repo/api';
import { Duration, Effect, Schema } from 'effect';
import type { SqlClient } from 'effect/sql';
import { rows, Row, toRow } from './boardRows';
import { toSummary } from './summary';
import { dot, fromBytes, normalize } from './vectors';

/** How many similar jobs a job page lists, at most. */
export const SIMILAR_LIMIT = 5;

/**
 * Below this cosine two posts share little more than being tech jobs
 * (text-embedding-3-large; 12 sampled open jobs on 2026-12-13: the best
 * match 0.54 to 0.72, the fifth 0.50 to 0.67). A niche role lists fewer.
 */
export const SIMILAR_MIN = 0.55;

/** An open job as similarity reads it: its summary and its post's vector. */
export interface Candidate {
  summary: JobSummary;
  vector: Float32Array;
}

const companyKey = (s: JobSummary) => s.company.trim().toLowerCase();

/**
 * The open jobs most like a post, by cosine: never the job itself or
 * another post from its company, best first.
 */
export const mostSimilar = (
  target: { id: number; company: string; vector: Float32Array },
  candidates: ReadonlyArray<Candidate>,
  limit = SIMILAR_LIMIT
): JobSummary[] => {
  const company = target.company.trim().toLowerCase();
  return candidates
    .filter(
      (c) =>
        c.summary.id !== target.id &&
        (company === '' || companyKey(c.summary) !== company)
    )
    .map((c) => ({ summary: c.summary, score: dot(target.vector, c.vector) }))
    .filter((c) => c.score >= SIMILAR_MIN)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((c) => c.summary);
};

const WithVector = Schema.Struct({
  ...Row.fields,
  embedding: Schema.Uint8Array,
});
const Target = Schema.Struct({ embedding: Schema.NullOr(Schema.Uint8Array) });

/**
 * Similar open jobs for a job page. The open jobs' vectors (a few MB) are
 * read at most every 5 minutes; a job without a vector gets none.
 */
export const similarJobs = (
  sql: SqlClient.SqlClient,
  open: ReturnType<SqlClient.SqlClient['literal']>
) =>
  Effect.gen(function* () {
    const candidates = yield* Effect.cachedWithTTL(
      sql`
        SELECT j.id::float8 AS id, j.parsed, j.posted_at,
               j.family_months::float8 AS family_months, j.embedding
        FROM app.jobs j WHERE ${open} AND j.embedding IS NOT NULL
      `.pipe(
        Effect.flatMap(rows(WithVector)),
        Effect.map((found) =>
          found.flatMap((r) =>
            toRow(r).map((row) => ({
              summary: toSummary(row),
              vector: normalize(fromBytes(r.embedding)),
            }))
          )
        ),
        Effect.orDie
      ),
      Duration.minutes(5)
    );

    /** For a job (its id, and its company as the page shows it). */
    return (job: { id: number; company: string }) =>
      Effect.gen(function* () {
        const [target] = yield* sql`
          SELECT embedding FROM app.jobs WHERE id = ${job.id}
        `.pipe(Effect.flatMap(rows(Target)), Effect.orDie);
        if (!target?.embedding) return [];
        return mostSimilar(
          { ...job, vector: normalize(fromBytes(target.embedding)) },
          yield* candidates
        );
      });
  });
