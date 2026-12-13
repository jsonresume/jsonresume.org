/**
 * The jobs pipeline, run once: import the newest Hacker News "Who is
 * hiring?" posts, parse, embed and group them (see @repo/jobs); then read
 * the roles in new posts and what each requires, and sum up role families
 * (@repo/careers/roles), after giving skills stored without a vector one
 * (embedSkills) and folding together skills stored under names that now
 * read as one (mergeSkills). The jsonresume-jobs timer runs it on the box;
 * `vite build --ssr server/jobs.ts` bundles it. JOBS_DAYS widens how far
 * back it parses and embeds; JOBS_REPARSE_BEFORE (an ISO time) parses again
 * posts parsed before it, after a prompt change.
 */
import { NodeRuntime } from '@effect/platform-node';
import {
  embedSkills,
  mergeSkills,
  refreshArchetypes,
  refreshRoles,
  RoleReaderFromEnv,
} from '@repo/careers/roles';
import { PgLive } from '@repo/database';
import { countThreads } from '@repo/hiring-trends/history';
import { importMentions } from '@repo/hiring-trends/mentions';
import { importSeekers } from '@repo/hiring-trends/seekers';
import {
  HackerNews,
  JobStore,
  OpenAiJobs,
  pipelineDefaults,
  runPipeline,
} from '@repo/jobs';
import { Cause, Config, Effect, Layer, Option } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { CareerSkills } from './careerSkills';
import { AiUsageLog } from './aiUsage';

/** Roles and archetypes: a failure here is logged, and the pipeline's run stands. */
const careers = Effect.gen(function* () {
  const vectors = yield* embedSkills();
  const skills = yield* mergeSkills();
  const roles = yield* refreshRoles();
  const archetypes = yield* refreshArchetypes();
  yield* Effect.logInfo('Job roles refreshed', {
    vectors,
    skills,
    roles,
    archetypes,
  });
}).pipe(
  Effect.provide(Layer.mergeAll(CareerSkills, RoleReaderFromEnv)),
  Effect.catchCause((cause) =>
    Effect.logWarning('Job roles not refreshed', {
      cause: Cause.pretty(cause),
    })
  )
);

/**
 * "Who wants to be hired?" posts, for the trends' supply side: the newest
 * two threads (SEEKER_THREADS to reach back; the series starts July 2014).
 * Read from their template lines, so no model and no cost.
 */
const seekers = Effect.gen(function* () {
  const count = yield* Config.Int('SEEKER_THREADS').pipe(Config.withDefault(2));
  const done = yield* importSeekers(count);
  yield* Effect.logInfo('Seekers imported', done);
  // Posts per thread, back to 2011 with HN_THREAD_COUNTS=200: the long chart.
  const threads = yield* Config.Int('HN_THREAD_COUNTS').pipe(
    Config.withDefault(2)
  );
  yield* Effect.logInfo('Threads counted', yield* countThreads(threads));
  // The skills each "Who is hiring?" post names, by keyword: the newest
  // two threads, or back to April 2011 with MENTION_THREADS=200. Free.
  const mentionThreads = yield* Config.Int('MENTION_THREADS').pipe(
    Config.withDefault(2)
  );
  yield* Effect.logInfo(
    'Mentions imported',
    yield* importMentions(mentionThreads)
  );
}).pipe(
  Effect.provide(FetchHttpClient.layer),
  Effect.catchCause((cause) =>
    Effect.logWarning('Seekers not imported', { cause: Cause.pretty(cause) })
  )
);

const main = Effect.gen(function* () {
  const days = yield* Config.Int('JOBS_DAYS').pipe(
    Config.withDefault(pipelineDefaults.days)
  );
  const reparse = yield* Config.option(Config.String('JOBS_REPARSE_BEFORE'));
  // A one-off backfill of older months (the timer imports the newest two
  // threads): JOBS_THREADS=40 JOBS_DAYS=1300 JOBS_PARSE_LIMIT=4000.
  const threads = yield* Config.Int('JOBS_THREADS').pipe(
    Config.withDefault(pipelineDefaults.threads)
  );
  const parseLimit = yield* Config.Int('JOBS_PARSE_LIMIT').pipe(
    Config.withDefault(pipelineDefaults.parseLimit)
  );
  yield* runPipeline({
    ...pipelineDefaults,
    threads,
    parseLimit,
    days,
    ...(Option.isSome(reparse) && { reparseBefore: new Date(reparse.value) }),
  });
  yield* careers;
  yield* seekers;
});

const services = Layer.mergeAll(
  JobStore.layer,
  HackerNews.layer.pipe(Layer.provide(FetchHttpClient.layer)),
  OpenAiJobs
).pipe(Layer.provideMerge(PgLive));

NodeRuntime.runMain(
  main.pipe(Effect.provide(Layer.merge(services, AiUsageLog)))
);
