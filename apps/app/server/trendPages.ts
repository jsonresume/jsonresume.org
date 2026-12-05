import { HiringTrendsService } from '@repo/hiring-trends';
import { Effect, type Layer, ManagedRuntime } from 'effect';
import type { Render } from './resumes';

/** Hono path patterns for the trends and a skill's page. */
export const trendsPath = '/jobs/trends';
export const skillTrendPath = '/jobs/trends/:skill{[^/]+}';
export const industryTrendPath = '/jobs/trends/industries/:industry{[^/]+}';

/**
 * Serves /jobs/trends, /jobs/trends/:skill and
 * /jobs/trends/industries/:industry: reads the trends, then
 * renders the app's route with them as router context (routes/trends.tsx).
 */
export function createTrendPages<E>(
  render: Render,
  services: Layer.Layer<HiringTrendsService, E>,
  options: { memoMap?: Layer.MemoMap } = {}
) {
  const runtime = ManagedRuntime.make(services, options);

  const overview = async (request: Request) =>
    render(request, {
      hiringTrends: await runtime.runPromise(
        Effect.flatMap(HiringTrendsService, (t) => t.overview)
      ),
    });

  const skill = async (request: Request) => {
    const slug = new URL(request.url).pathname.split('/')[3] ?? '';
    const found = await runtime.runPromise(
      Effect.flatMap(HiringTrendsService, (t) =>
        t.skill(slug).pipe(Effect.orElseSucceed(() => null))
      )
    );
    const page = await render(request, { skillTrend: found });
    return found
      ? page
      : new Response(page.body, { status: 404, headers: page.headers });
  };

  const industry = async (request: Request) => {
    const slug = new URL(request.url).pathname.split('/')[4] ?? '';
    const found = await runtime.runPromise(
      Effect.flatMap(HiringTrendsService, (t) =>
        t.industry(slug).pipe(Effect.orElseSucceed(() => null))
      )
    );
    const page = await render(request, { industryTrend: found });
    return found
      ? page
      : new Response(page.body, { status: 404, headers: page.headers });
  };

  return { overview, skill, industry, dispose: () => runtime.dispose() };
}

/** The trend pages' paths with their handlers, for the server's routes. */
export const trendRoutes = (pages: ReturnType<typeof createTrendPages>) => [
  { path: trendsPath, fetch: pages.overview },
  { path: skillTrendPath, fetch: pages.skill },
  { path: industryTrendPath, fetch: pages.industry },
];
