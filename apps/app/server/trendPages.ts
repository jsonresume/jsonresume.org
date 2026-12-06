import { HiringTrendsService } from '@repo/hiring-trends';
import { Effect, type Layer, ManagedRuntime } from 'effect';
import type { RouterContext } from '../src/routes/root';
import type { Render } from './resumes';

type TrendsOf = HiringTrendsService['Service'];

/** Hono path patterns for the trends and a skill's page. */
export const trendsPath = '/jobs/trends';
export const skillTrendPath = '/jobs/trends/:skill{[^/]+}';
export const industryTrendPath = '/jobs/trends/industries/:industry{[^/]+}';
export const countryTrendPath = '/jobs/trends/countries/:country{[^/]+}';
export const monthTrendPath = '/jobs/trends/months/:month{[^/]+}';

/**
 * Serves /jobs/trends, /jobs/trends/:skill,
 * /jobs/trends/industries/:industry and /jobs/trends/countries/:country:
 * reads the trends, then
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

  /** A page for the path segment at `at`, or the 404 page without one. */
  const one =
    <A, E>(
      at: number,
      find: (t: TrendsOf, slug: string) => Effect.Effect<A, E>,
      context: (found: A | null) => RouterContext
    ) =>
    async (request: Request) => {
      const slug = new URL(request.url).pathname.split('/')[at] ?? '';
      const found = await runtime.runPromise(
        Effect.flatMap(HiringTrendsService, (t) =>
          find(t, slug).pipe(Effect.orElseSucceed(() => null))
        )
      );
      const page = await render(request, context(found));
      return found
        ? page
        : new Response(page.body, { status: 404, headers: page.headers });
    };

  const skill = one(
    3,
    (t, slug) => t.skill(slug),
    (skillTrend) => ({ skillTrend })
  );
  const industry = one(
    4,
    (t, slug) => t.industry(slug),
    (industryTrend) => ({ industryTrend })
  );
  const country = one(
    4,
    (t, slug) => t.country(slug),
    (countryTrend) => ({ countryTrend })
  );

  const month = one(
    4,
    (t, slug) => t.month(slug),
    (hiringMonth) => ({ hiringMonth })
  );

  return {
    overview,
    skill,
    industry,
    country,
    month,
    dispose: () => runtime.dispose(),
  };
}

/** The trend pages' paths with their handlers, for the server's routes. */
export const trendRoutes = (pages: ReturnType<typeof createTrendPages>) => [
  { path: trendsPath, fetch: pages.overview },
  { path: skillTrendPath, fetch: pages.skill },
  { path: industryTrendPath, fetch: pages.industry },
  { path: countryTrendPath, fetch: pages.country },
  { path: monthTrendPath, fetch: pages.month },
];
