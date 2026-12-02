import { Accounts } from '@repo/accounts';
import {
  Direction,
  Job,
  JobDocument,
  JobMark,
  JobMatch,
  JobSummary,
  PassReason,
  Seniority,
} from '@repo/api';
import { filterJobs } from '@repo/job-board/filters';
import { Filters, filtersOf, limitOf } from './jobFilters';
import { careerDirections, JobBoard, JobMatcher, toSummary } from '@repo/jobs';
import { track } from '@repo/posthog';
import { Effect, Schema } from 'effect';
import { Tool, Toolkit } from 'effect/ai';
import { caller, describe, failing, failWith, hints } from './context';
import { Count, optional } from './params';

const jobUrl = (id: number) => `https://jsonresume.org/jobs/${id}`;

const Marked = Schema.Struct({
  job: JobSummary,
  mark: JobMark,
  feedback: Schema.NullOr(Schema.String),
  markedAt: Schema.String,
});

export const JobToolkit = Toolkit.make(
  Tool.make('search_jobs', {
    description: describe('search_jobs'),
    parameters: Schema.Struct(Filters),
    success: Schema.Struct({
      total: Schema.Number,
      jobs: Schema.Array(JobSummary),
    }),
    ...failing,
  }).annotateMerge(hints('search_jobs')),
  Tool.make('match_jobs', {
    description: describe('match_jobs'),
    parameters: Schema.Struct({
      ...Filters,
      include_marked: optional(
        Schema.Boolean,
        'Also return jobs already marked (default: only unmarked ones)'
      ),
    }),
    success: Schema.Struct({
      total: Schema.Number,
      jobs: Schema.Array(JobMatch),
    }),
    ...failing,
  }).annotateMerge(hints('match_jobs')),
  Tool.make('get_job', {
    description: describe('get_job'),
    parameters: Schema.Struct({ id: Count }),
    success: Schema.Struct({
      job: Job,
      url: Schema.String,
      mark: Schema.NullOr(JobMark),
    }),
    ...failing,
  }).annotateMerge(hints('get_job')),
  Tool.make('get_job_document', {
    description: describe('get_job_document'),
    parameters: Schema.Struct({ id: Count }),
    success: JobDocument,
    ...failing,
  }).annotateMerge(hints('get_job_document')),
  Tool.make('mark_job', {
    description: describe('mark_job'),
    parameters: Schema.Struct({
      id: Count,
      mark: Schema.NullOr(JobMark),
      note: optional(Schema.String),
      reason: optional(PassReason, 'Why it is not for you (not_interested)'),
    }),
    success: Schema.Struct({ id: Schema.Number, mark: Schema.NullOr(JobMark) }),
    ...failing,
  }).annotateMerge(hints('mark_job')),
  Tool.make('get_career_directions', {
    description: describe('get_career_directions'),
    success: Schema.Array(Direction),
    ...failing,
  }).annotateMerge(hints('get_career_directions')),
  Tool.make('list_marked_jobs', {
    description: describe('list_marked_jobs'),
    parameters: Schema.Struct({ mark: optional(JobMark) }),
    success: Schema.Array(Marked),
    ...failing,
  }).annotateMerge(hints('list_marked_jobs'))
);

/** Needs Accounts, JobBoard and JobMatcher. */
export const JobHandlers = JobToolkit.toLayer(
  Effect.gen(function* () {
    const accounts = yield* Accounts;
    const board = yield* JobBoard;
    const matcher = yield* JobMatcher;
    return {
      search_jobs: (input) =>
        Effect.map(board.board, ({ jobs }) => {
          const found = filterJobs(jobs, filtersOf(input));
          return { total: found.length, jobs: found.slice(0, limitOf(input)) };
        }),
      match_jobs: (input) =>
        Effect.gen(function* () {
          const user = yield* caller;
          const { resume } = yield* accounts.currentResume(user.id);
          const ranked = yield* matcher
            .rank(resume, user.id)
            .pipe(
              Effect.mapError(() =>
                failWith(
                  'Your resume is empty. Add to it with save_resume first.',
                  'empty_resume'
                )
              )
            );
          const matches = ranked
            .filter((r) => input.include_marked || r.mark === null)
            .map((r) => ({
              ...toSummary(r.row),
              score: r.score,
              mark: r.mark,
              role: r.role,
              why: r.why,
            }));
          const found = filterJobs(matches, filtersOf(input));
          return { total: found.length, jobs: found.slice(0, limitOf(input)) };
        }),
      get_job: ({ id }) =>
        Effect.gen(function* () {
          const job = yield* board
            .job(id)
            .pipe(
              Effect.mapError(() => failWith(`No job ${id}.`, 'not_found'))
            );
          const user = yield* Effect.option(caller);
          const mark =
            user._tag === 'Some'
              ? yield* matcher.markOf(user.value.id, id)
              : null;
          return { job, url: jobUrl(id), mark };
        }),
      get_job_document: ({ id }) =>
        board
          .document(id)
          .pipe(Effect.mapError(() => failWith(`No job ${id}.`, 'not_found'))),
      mark_job: ({ id, mark, note, reason }) =>
        Effect.gen(function* () {
          const user = yield* caller;
          if (!(yield* matcher.exists(id)))
            return yield* failWith(`No job ${id}.`, 'not_found');
          const shown = yield* matcher.mark(user.id, id, mark, note ?? null, {
            reason,
            source: 'mcp',
          });
          yield* track(user.id, 'job_marked', {
            job_id: id,
            mark,
            reason: reason ?? null,
            source: 'mcp',
            ...shown,
          });
          return { id, mark };
        }),
      get_career_directions: () =>
        Effect.gen(function* () {
          const user = yield* caller;
          const { resume } = yield* accounts.currentResume(user.id);
          const ranked = yield* matcher
            .rank(resume, user.id)
            .pipe(
              Effect.mapError(() =>
                failWith(
                  'Your resume is empty. Add to it first.',
                  'empty_resume'
                )
              )
            );
          return careerDirections(ranked, resume);
        }),
      list_marked_jobs: ({ mark }) =>
        Effect.gen(function* () {
          const user = yield* caller;
          const found = yield* matcher.marked(user.id, mark ?? null);
          return found.map((m) => ({
            ...m,
            markedAt: m.markedAt.toISOString(),
          }));
        }),
    };
  })
);
