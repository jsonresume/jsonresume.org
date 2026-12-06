import { HiringTrendsService } from '@repo/hiring-trends';
import { skillSlug } from '@repo/hiring-trends/slug';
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
    const page = await render(request, {
      job: found,
      jobSkillTrends: found ? await read(() => trendSlugs(found.skills)) : {},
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

  return { board, job, company, dispose: () => runtime.dispose() };
}

/** /api-keys: where the jobs CLI and its docs send people for a key. */
export const apiKeysRoute = {
  path: '/api-keys',
  fetch: async () =>
    new Response(null, {
      status: 301,
      headers: { location: '/dashboard/settings#api-keys' },
    }),
};
