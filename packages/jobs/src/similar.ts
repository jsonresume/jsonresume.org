import type { JobSummary } from '@repo/api';
import { Duration, Effect, Schema } from 'effect';
import type { SqlClient } from 'effect/sql';
import { rows, Row, toRow } from './boardRows';
import type { Placed } from './eligibility';
import { companyKey as pageKey } from './families';
import { reachOf, sameReach } from './reach';
import {
  rankByWords,
  skillWords,
  titleWords,
  type WordCandidate,
} from './similarWords';
import { companySlug, toSummary } from './summary';

export { reachOf };
import { dot, fromBytes, normalize } from './vectors';

/** How many similar jobs a job page lists, at most. */
export const SIMILAR_LIMIT = 5;

/**
 * Below this cosine two posts share little more than being tech jobs
 * (text-embedding-3-large; 12 sampled open jobs on 2026-12-13: the best
 * match 0.54 to 0.72, the fifth 0.50 to 0.67). A niche role lists fewer.
 */
export const SIMILAR_MIN = 0.55;

/**
 * An open job as similarity reads it: its summary and its post's vector,
 * null until embedded (posts while the model account refuses work).
 */
export interface Candidate {
  summary: JobSummary;
  vector: Float32Array | null;
}

/** A company as its page matches it ("Acme, Inc." is Acme): see openAt. */
const companyKey = (name: string) => pageKey(companySlug(name));

/**
 * The open jobs most like a post, by cosine: never the job itself, another
 * post from its company, or one nobody who can take it could take too (a
 * US-only post listed Europe-only ones), best first.
 */
export const mostSimilar = (
  target: Placed & { id: number; company: string; vector: Float32Array },
  candidates: ReadonlyArray<Candidate>,
  limit = SIMILAR_LIMIT
): JobSummary[] =>
  candidates
    .filter(listable(target))
    .flatMap((c) =>
      c.vector
        ? [{ summary: c.summary, score: dot(target.vector, c.vector) }]
        : []
    )
    .filter((c) => c.score >= SIMILAR_MIN)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((c) => c.summary);

/** Not the job itself, another post from its company, or out of its reach. */
const listable = (target: Placed & { id: number; company: string }) => {
  const company = companyKey(target.company);
  return (c: { summary: JobSummary }) =>
    c.summary.id !== target.id &&
    (company === '' || companyKey(c.summary.company) !== company) &&
    sameReach(target, c.summary);
};

const WithVector = Schema.Struct({
  ...Row.fields,
  embedding: Schema.NullOr(Schema.Uint8Array),
});
const Target = Schema.Struct({ embedding: Schema.NullOr(Schema.Uint8Array) });

/**
 * Similar open jobs for a job page, and how many its company has open. The
 * open jobs' vectors (a few MB) are read at most every 5 minutes, so the
 * count can trail the company page by as much.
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
        FROM app.jobs j WHERE ${open}
      `.pipe(
        Effect.flatMap(rows(WithVector)),
        Effect.map((found) =>
          found.flatMap((r) =>
            toRow(r).map((row): Candidate & WordCandidate => ({
              summary: toSummary(row),
              vector: r.embedding ? normalize(fromBytes(r.embedding)) : null,
              skills: skillWords(row.posting.skills),
              title: titleWords(row.posting.title),
            }))
          )
        ),
        Effect.orDie
      ),
      Duration.minutes(5)
    );

    return (job: SimilarTarget) =>
      Effect.gen(function* () {
        const [target] = yield* sql`
          SELECT embedding FROM app.jobs WHERE id = ${job.id}
        `.pipe(Effect.flatMap(rows(Target)), Effect.orDie);
        const vector = target?.embedding
          ? normalize(fromBytes(target.embedding))
          : null;
        const all = yield* candidates;
        return {
          similar: pickSimilar(job, vector, all),
          companyOpen: openAt(job.companySlug, all),
        };
      });
  });

/**
 * How many open jobs its company page lists: matched by name as that page
 * matches them (companyLookup.ts), 0 for a post that names no company.
 */
export const openAt = (
  slug: string,
  all: ReadonlyArray<{ summary: JobSummary }>
): number => {
  const key = pageKey(slug);
  return key === ''
    ? 0
    : all.filter((c) => pageKey(companySlug(c.summary.company)) === key).length;
};

/**
 * A job: its id, title, skills, its company as the page shows it (and as
 * its company page's slug) and where it is open.
 */
export type SimilarTarget = Placed & {
  id: number;
  company: string;
  companySlug: string;
  title: string;
  skillDetails: ReadonlyArray<{
    name: string;
    keywords: ReadonlyArray<string>;
  }>;
};

/**
 * A job page's similar jobs. Jobs without a vector (posted while the model
 * account refuses work) are matched by shared skills and title words: for a
 * post with a vector, after those close by vector (77% of such word picks
 * are close by vector too, similarWords.ts).
 */
export const pickSimilar = (
  job: SimilarTarget,
  vector: Float32Array | null,
  all: ReadonlyArray<Candidate & WordCandidate>
): JobSummary[] => {
  const mine = {
    skills: skillWords(job.skillDetails),
    title: titleWords(job.title),
  };
  const byWords = (pool: ReadonlyArray<Candidate & WordCandidate>) =>
    rankByWords(mine, pool.filter(listable(job)));
  if (!vector) return byWords(all).slice(0, SIMILAR_LIMIT);
  return [
    ...mostSimilar({ ...job, vector }, all),
    ...byWords(all.filter((c) => c.vector === null)),
  ].slice(0, SIMILAR_LIMIT);
};
