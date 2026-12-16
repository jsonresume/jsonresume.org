import { Cause, Clock, Effect, Option } from 'effect';
import { embedPending } from './embedStep';
import { repostFamilies } from './families';
import { refreshFacts } from './factsRefresh';
import { HackerNews } from './hackerNews';
import { accountProblem, JobParser } from './parser';
import { JobStore } from './store';
import { fromBytes } from './vectors';

export interface PipelineOptions {
  /** How many of the newest threads to import (late posts reach last month's). */
  threads: number;
  /** Most posts parsed in one run. */
  parseLimit: number;
  /** Posts older than this many days are no longer parsed or embedded. */
  days: number;
  concurrency: number;
  /** Parse again posts parsed before this time (after a prompt change). */
  reparseBefore?: Date;
}

export const defaults: PipelineOptions = {
  threads: 2,
  parseLimit: 400,
  days: 120,
  concurrency: 16,
};

/** Repost families look this far back: a role reposted for months. */
const FAMILY_DAYS = 365;
/** A listing missing more posts than this is partial (a hiccup), not deletions. */
const missingAllowed = (known: number) => Math.max(5, known * 0.1);

const daysAgo = (days: number) =>
  Clock.currentTimeMillis.pipe(
    Effect.map((now) => new Date(now - days * 86_400_000))
  );

/**
 * One run of the jobs pipeline: import the newest "Who is hiring?" posts,
 * parse new ones into Postings, embed them, then regroup repost families.
 * Each run is recorded in app.job_runs with its counts, or its error;
 * modelRefused counts posts the model account refused (credit, quota, key),
 * left for the next run, which the uptime check alerts on.
 */
export const runPipeline = Effect.fn('Jobs.pipeline')(function* (
  options: PipelineOptions = defaults
) {
  const store = yield* JobStore;
  const hn = yield* HackerNews;
  const parser = yield* JobParser;
  const stats: Record<string, number> = {
    fetched: 0,
    added: 0,
    removed: 0,
    parsed: 0,
    notJobs: 0,
    parseFailed: 0,
    embedded: 0,
    families: 0,
    facts: 0,
  };
  const count = (key: string, n = 1) =>
    Effect.sync(() => {
      stats[key] = (stats[key] ?? 0) + n;
    });
  const runId = yield* store.startRun;

  const importPosts = Effect.gen(function* () {
    for (const thread of yield* hn.threads(options.threads)) {
      const posts = yield* hn.posts(thread);
      yield* count('fetched', posts.length);
      yield* count('added', yield* store.addPosts(posts));
      const known = yield* store.threadSize(thread.id);
      if (known - posts.length <= missingAllowed(known)) {
        const live = posts.map((p) => p.id);
        yield* count('removed', yield* store.markRemoved(thread.id, live));
      }
      yield* Effect.logInfo(`${thread.title}: ${posts.length} posts`);
    }
  });

  const parse = Effect.gen(function* () {
    const since = yield* daysAgo(options.days);
    const rows = yield* store.toParse(
      options.parseLimit,
      since,
      options.reparseBefore
    );
    yield* Effect.logInfo(`parsing ${rows.length} posts`);
    yield* Effect.forEach(
      rows,
      ({ id, html }) =>
        parser.parse(html).pipe(
          Effect.flatMap(
            Option.match({
              onSome: (posting) =>
                store
                  .saveParsed(id, posting)
                  .pipe(Effect.andThen(count('parsed'))),
              onNone: () =>
                store.notAJob(id).pipe(Effect.andThen(count('notJobs'))),
            })
          ),
          Effect.catchTag('ParseFailed', (e) =>
            accountProblem(e.message)
              ? count('modelRefused')
              : store
                  .parseFailed(id, e.message)
                  .pipe(
                    Effect.andThen(count('parseFailed')),
                    Effect.andThen(Effect.logWarning(`job ${id}: ${e.message}`))
                  )
          )
        ),
      { concurrency: options.concurrency, discard: true }
    );
  });

  const regroup = Effect.gen(function* () {
    const rows = yield* store.forFamilies(yield* daysAgo(FAMILY_DAYS));
    const families = repostFamilies(
      rows.map((r) => ({
        id: r.id,
        company: r.company,
        title: r.title,
        postedAt: r.posted_at,
        vector: r.embedding ? fromBytes(r.embedding) : null,
      }))
    );
    yield* store.saveFamilies(families);
    yield* count(
      'families',
      families.filter((f) => f.months > 1 && f.id === f.familyId).length
    );
  });

  const exit = yield* Effect.exit(
    importPosts.pipe(
      Effect.andThen(parse),
      Effect.andThen(
        daysAgo(options.days).pipe(
          Effect.flatMap((since) => embedPending(since, count))
        )
      ),
      Effect.andThen(
        refreshFacts().pipe(Effect.flatMap(({ read }) => count('facts', read)))
      ),
      // Families change when jobs come or go, or are parsed outside a run
      // (apply-parses.ts, while the model account refuses work).
      Effect.andThen(
        Effect.gen(function* () {
          const unplaced = yield* store.withoutFamily(
            yield* daysAgo(FAMILY_DAYS)
          );
          if ((stats.embedded ?? 0) + (stats.removed ?? 0) + unplaced > 0)
            yield* regroup;
        })
      )
    )
  );
  const error =
    exit._tag === 'Failure'
      ? Cause.pretty(exit.cause).slice(0, 2000)
      : undefined;
  yield* store.finishRun(runId, stats, error);
  yield* Effect.logInfo('jobs pipeline finished', { ...stats, error });
  yield* exit;
  return stats;
});
