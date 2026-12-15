import type { JobSummary } from '@repo/api';
import { Duration, Effect, Schema } from 'effect';
import type { SqlClient } from 'effect/sql';
import { rows, Row, toRow } from './boardRows';
import { eligibility, type Placed } from './eligibility';
import {
  rankByWords,
  skillWords,
  titleWords,
  type WordCandidate,
} from './similarWords';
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
 * Where most visitors to job pages are (Google landings 12-07..12-13: US
 * 120 of 227, India 46, then Pakistan, the UK, Canada, Nigeria, Germany),
 * plus the rest of the big markets: enough to tell whether two jobs can be
 * taken from the same country.
 */
const PROBES = [
  'US',
  'IN',
  'GB',
  'CA',
  'DE',
  'FR',
  'NL',
  'ES',
  'IT',
  'IE',
  'PL',
  'PT',
  'SE',
  'UA',
  'RO',
  'TR',
  'BR',
  'MX',
  'AR',
  'CO',
  'NG',
  'KE',
  'ZA',
  'EG',
  'PK',
  'ID',
  'PH',
  'SG',
  'JP',
  'AU',
];

const reaches = new WeakMap<object, ReadonlySet<string> | 'anywhere'>();

/**
 * The countries someone can take a job from, among the probes and its own;
 * "anywhere" when it is open worldwide or where can't be told.
 */
export const reachOf = (job: Placed): ReadonlySet<string> | 'anywhere' => {
  const known = reaches.get(job);
  if (known) return known;
  const probes = job.countryCode
    ? [...PROBES, job.countryCode.toUpperCase()]
    : PROBES;
  const read = probes.map((c) => [c, eligibility(job, c)] as const);
  const reach =
    job.remote === 'remote_global' || read.every(([, e]) => e === 'unclear')
      ? 'anywhere'
      : new Set(read.filter(([, e]) => e === 'yes').map(([c]) => c));
  reaches.set(job, reach);
  return reach;
};

/** Whether someone could take both jobs from the same country. */
const sameReach = (a: Placed, b: Placed) => {
  const [x, y] = [reachOf(a), reachOf(b)];
  return x === 'anywhere' || y === 'anywhere' || [...x].some((c) => y.has(c));
};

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
    .map((c) => ({ summary: c.summary, score: dot(target.vector, c.vector) }))
    .filter((c) => c.score >= SIMILAR_MIN)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((c) => c.summary);

/** Not the job itself, another post from its company, or out of its reach. */
const listable = (target: Placed & { id: number; company: string }) => {
  const company = target.company.trim().toLowerCase();
  return (c: { summary: JobSummary }) =>
    c.summary.id !== target.id &&
    (company === '' || companyKey(c.summary) !== company) &&
    sameReach(target, c.summary);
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
            toRow(r).map((row): Candidate & WordCandidate => ({
              summary: toSummary(row),
              vector: normalize(fromBytes(r.embedding)),
              skills: skillWords(row.posting.skills),
              title: titleWords(row.posting.title),
            }))
          )
        ),
        Effect.orDie
      ),
      Duration.minutes(5)
    );

    /**
     * For a job: its id, title, skills, its company as the page shows it and
     * where it is open. A job without a vector (posted while the model account
     * refuses work) is matched by shared skills and title words instead.
     */
    return (
      job: Placed & {
        id: number;
        company: string;
        title: string;
        skillDetails: ReadonlyArray<{
          name: string;
          keywords: ReadonlyArray<string>;
        }>;
      }
    ) =>
      Effect.gen(function* () {
        const [target] = yield* sql`
          SELECT embedding FROM app.jobs WHERE id = ${job.id}
        `.pipe(Effect.flatMap(rows(Target)), Effect.orDie);
        if (!target?.embedding)
          return rankByWords(
            {
              skills: skillWords(job.skillDetails),
              title: titleWords(job.title),
            },
            (yield* candidates).filter(listable(job))
          ).slice(0, SIMILAR_LIMIT);
        return mostSimilar(
          { ...job, vector: normalize(fromBytes(target.embedding)) },
          yield* candidates
        );
      });
  });
