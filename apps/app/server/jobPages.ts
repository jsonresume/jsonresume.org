import { HiringTrendsService } from '@repo/hiring-trends';
import { skillSlug } from '@repo/hiring-trends/slug';
import { JOBS_FEED_PATH, jobsFeed } from '@repo/job-board/feed';
import { JobBoard, skillKey } from '@repo/jobs';
import { Effect, type Layer, ManagedRuntime } from 'effect';
import type { Render } from './resumes';

/**
 * Which of a job's skills have a trend page (/jobs/trends/:skill), to its
 * slug. The trends reload hourly (about half a second, on whichever page
 * asks first); if they can't load, the page shows plain badges.
 */
const trendSlugs = (skills: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const tracked = new Set(yield* (yield* HiringTrendsService).skillKeys);
    return Object.fromEntries(
      skills.flatMap((skill) => {
        const key = skillKey(skill);
        return tracked.has(key) ? [[skill, skillSlug(key)]] : [];
      })
    );
  }).pipe(Effect.orElseSucceed((): Record<string, string> => ({})));

/**
 * The visitor's country as Cloudflare reads it from their address, for the
 * board to offer "only jobs open to people in …". Used for that render
 * only, never stored or sent anywhere; undefined when unknown or Tor (T1).
 */
const visitorCountry = (request: Request) => {
  const code = request.headers.get('cf-ipcountry')?.toUpperCase() ?? '';
  return /^[A-Z]{2}$/.test(code) && code !== 'XX' && code !== 'T1'
    ? code
    : undefined;
};

const MODEL_TTL_MS = 10 * 60_000;

/** Hono path patterns for the board and a job. */
export const jobsPath = '/jobs';
export const jobPath = '/jobs/:id{[0-9]+}';
export const companyPath = '/jobs/companies/:slug{[a-z0-9-]+}';

/**
 * Serves /jobs, /jobs/:id and /jobs/companies/:slug: reads the board, the
 * job or the company, then renders the app's route with it as router
 * context (see src/routes/jobs.tsx).
 */
export function createJobPages<E>(
  render: Render,
  services: Layer.Layer<JobBoard | HiringTrendsService, E>,
  options: { memoMap?: Layer.MemoMap } = {}
) {
  const runtime = ManagedRuntime.make(services, options);
  const read = <A, E2>(
    f: (
      board: JobBoard['Service']
    ) => Effect.Effect<A, E2, JobBoard | HiringTrendsService>
  ) =>
    runtime.runPromise(
      Effect.gen(function* () {
        return yield* f(yield* JobBoard);
      })
    );

  /**
   * Whether the model account refused work in the jobs pipeline's last run
   * (credit, quota or key, #1150). Pathways can't answer then, so the job
   * page doesn't offer it (out of credit from 2026-12-13). Read at most
   * every ten minutes; unknown counts as working.
   */
  let model = { at: 0, out: false };
  const modelOut = async () => {
    if (Date.now() - model.at < MODEL_TTL_MS) return model.out;
    const out = await read((b) =>
      b.status.pipe(
        Effect.map(({ lastRun }) =>
          // A run still going (or one that died) has no counts yet: keep
          // what the last finished run said.
          lastRun && lastRun.finishedAt === null
            ? model.out
            : (lastRun?.stats['modelRefused'] ?? 0) > 0
        ),
        Effect.catchCause(() => Effect.succeed(false))
      )
    );
    model = { at: Date.now(), out };
    return out;
  };

  const board = async (request: Request) =>
    render(request, {
      jobBoard: await read((b) => b.board),
      visitorCountry: visitorCountry(request),
    });

  const job = async (request: Request) => {
    const id = Number(new URL(request.url).pathname.split('/')[2]);
    const found = await read((b) =>
      b.job(id).pipe(Effect.orElseSucceed(() => null))
    );
    const [jobSkillTrends, jobModelOut] = found
      ? await Promise.all([read(() => trendSlugs(found.skills)), modelOut()])
      : [{}, false];
    const page = await render(request, {
      job: found,
      jobSkillTrends,
      jobModelOut,
    });
    return found
      ? page
      : new Response(page.body, { status: 404, headers: page.headers });
  };

  const company = async (request: Request) => {
    const slug = new URL(request.url).pathname.split('/')[3] ?? '';
    const found = await read((b) =>
      b.company(slug).pipe(Effect.orElseSucceed(() => null))
    );
    const page = await render(request, { company: found });
    return found
      ? page
      : new Response(page.body, { status: 404, headers: page.headers });
  };

  /** /jobs/feed.xml: the board's newest posts as Atom, with its filters. */
  const feed = (site: string) => async (request: Request) => {
    const params = new URL(request.url).searchParams;
    const { jobs } = await read((b) => b.board);
    const xml = jobsFeed(
      site.replace(/\/$/, '') || 'https://jsonresume.org',
      jobs,
      {
        q: params.get('q'),
        where: params.get('where'),
        level: params.get('level'),
        pay: params.get('pay'),
        in: params.get('in'),
        industry: params.get('industry'),
      }
    );
    return new Response(xml, {
      headers: {
        'content-type': 'application/atom+xml; charset=utf-8',
        'access-control-allow-origin': '*',
        'cache-control': 'public, max-age=900',
      },
    });
  };

  return { board, job, company, feed, dispose: () => runtime.dispose() };
}

/** The board, its feed, a job and a company, as the site app mounts them. */
export const jobRoutes = (
  pages: ReturnType<typeof createJobPages>,
  site: string
) => [
  { path: jobsPath, fetch: pages.board },
  { path: JOBS_FEED_PATH, fetch: pages.feed(site) },
  { path: jobPath, fetch: pages.job },
  { path: companyPath, fetch: pages.company },
];

/** /api-keys: where the jobs CLI and its docs send people for a key. */
export const apiKeysRoute = {
  path: '/api-keys',
  fetch: async () =>
    new Response(null, {
      status: 301,
      headers: { location: '/dashboard/settings#api-keys' },
    }),
};
