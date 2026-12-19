import {
  JobNotFound,
  type CompanyProfile,
  type JobBoard as Board,
  type JobsStatus,
} from '@repo/api';
import { Context, Effect, Layer } from 'effect';
import { SqlClient } from 'effect/sql';
import {
  Counts,
  Full,
  monthTitle,
  rows,
  Row,
  Run,
  Thread,
  toRow,
} from './boardRows';
import { toJob, toSummary } from './summary';
import { toJobDocument } from './jobDocument';
import { companyLookup } from './companyLookup';
import { similarJobs } from './similar';

/** Jobs stay on the board this long: two monthly threads. */
export const OPEN_DAYS = 62;

/** Open on the board: parsed, still listed, recent, and the newest of its family. */
export const openJobs = `
  j.parsed IS NOT NULL AND j.removed_at IS NULL
  AND j.posted_at >= now() - make_interval(days => ${OPEN_DAYS})
  AND NOT EXISTS (
    SELECT 1 FROM app.jobs n
    WHERE n.family_id = j.family_id AND n.posted_at > j.posted_at AND n.removed_at IS NULL
  )`;

/** What the board and job pages read. Database errors are defects. */
export class JobBoard extends Context.Service<
  JobBoard,
  Effect.Success<typeof make>
>()('@repo/jobs/JobBoard') {
  static readonly layer = Layer.effect(
    JobBoard,
    Effect.suspend(() => make)
  );
}

const make = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const open = sql.literal(openJobs);

  const board: Effect.Effect<Board> = Effect.gen(function* () {
    const jobs = yield* sql`
      SELECT j.id::float8 AS id, j.parsed, j.posted_at, j.family_months::float8 AS family_months,
             f.facts->'sectors' AS sectors
      FROM app.jobs j LEFT JOIN app.job_facts f ON f.job_id = j.id
      WHERE ${open} ORDER BY j.posted_at DESC
    `.pipe(Effect.flatMap(rows(Row)));
    const [thread] = yield* sql`
      SELECT thread_id::float8 AS id, min(posted_at) AS first FROM app.jobs
      GROUP BY thread_id ORDER BY thread_id DESC LIMIT 1
    `.pipe(Effect.flatMap(rows(Thread)));
    return {
      jobs: jobs.flatMap(toRow).map(toSummary),
      thread: thread
        ? { id: thread.id, title: monthTitle(thread.first) }
        : null,
    };
  }).pipe(Effect.orDie);

  /** A parsed job, open or not, with its post. */
  const find = (id: number) =>
    sql`
      SELECT j.id::float8 AS id, j.parsed, j.posted_at, j.family_months::float8 AS family_months,
             j.html, j.author, NOT (${open}) AS closed
      FROM app.jobs j WHERE j.id = ${id} AND j.parsed IS NOT NULL
    `.pipe(
      Effect.flatMap(rows(Full)),
      Effect.orDie,
      Effect.flatMap(([full]) => {
        const [row] = full ? toRow(full) : [];
        return full && row
          ? Effect.succeed({ row, full })
          : Effect.fail(new JobNotFound());
      })
    );

  const similar = yield* similarJobs(sql, open);

  const companies = yield* companyLookup(sql, open);

  /**
   * A job with the open jobs most like it (`similar`, see similar.ts), how
   * many its company has open (`companyOpen`) and whether its company has a
   * page (`companyPage`).
   */
  const job = (id: number) =>
    find(id).pipe(
      Effect.map(({ row, full }) => toJob(row, full)),
      Effect.flatMap((found) =>
        Effect.map(
          Effect.all([similar(found), companies.hasPage(found.companySlug)]),
          // Open jobs prove a page the 10-minute index may not know yet.
          ([more, listed]) => ({
            ...found,
            ...more,
            companyPage: listed || more.companyOpen > 0,
          })
        )
      )
    );

  /** The job as a job-schema v1 document (#353). */
  const document = (id: number) =>
    find(id).pipe(
      Effect.map(({ row, full }) =>
        toJobDocument(row, `https://jsonresume.org/jobs/${id}`, full.html)
      )
    );

  /**
   * A company page. With none open, the open jobs most like its newest past
   * role (`similar`): 3 in 20 search visitors to such a page went on, 27 in
   * 48 to one with open jobs (2026-12-19).
   */
  const company = (slug: string) =>
    companies.lookup(slug).pipe(
      Effect.flatMap((profile): Effect.Effect<CompanyProfile> => {
        const newest =
          profile.jobs.length === 0 ? profile.past?.[0] : undefined;
        if (!newest) return Effect.succeed(profile);
        return find(newest.id).pipe(
          Effect.flatMap(({ row, full }) => similar(toJob(row, full))),
          Effect.map(({ similar: more }) =>
            more.length > 0 ? { ...profile, similar: more } : profile
          ),
          Effect.catchTag('JobNotFound', () => Effect.succeed(profile))
        );
      })
    );

  const status: Effect.Effect<JobsStatus> = Effect.gen(function* () {
    const [run] = yield* sql`
      SELECT started_at, finished_at, ok, stats, error FROM app.job_runs
      ORDER BY id DESC LIMIT 1
    `.pipe(Effect.flatMap(rows(Run)));
    const [counts] = yield* sql`
      SELECT (SELECT count(*) FROM app.jobs j WHERE ${open})::float8 AS open,
             (SELECT count(*) FROM app.jobs WHERE removed_at IS NULL
                AND posted_at >= now() - make_interval(days => ${OPEN_DAYS})
                AND (parsed IS NULL AND parse_attempts < 3 OR parsed IS NOT NULL AND embedding IS NULL))::float8 AS pending,
             (SELECT max(finished_at) FROM app.job_runs WHERE ok) AS last_success
    `.pipe(Effect.flatMap(rows(Counts)));
    return {
      lastRun: run
        ? {
            startedAt: run.started_at.toISOString(),
            finishedAt: run.finished_at?.toISOString() ?? null,
            ok: run.ok,
            stats: run.stats,
            error: run.error,
          }
        : null,
      lastSuccessAt: counts?.last_success?.toISOString() ?? null,
      open: counts?.open ?? 0,
      pending: counts?.pending ?? 0,
    };
  }).pipe(Effect.orDie);

  return { board, job, document, company, find, status };
});
