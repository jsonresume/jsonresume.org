import { HiringTrendsService, skillSlug } from '@repo/hiring-trends';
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

  /**
   * A page for the path segment at `at`, or the 404 page without one; a
   * permanent redirect to `canonical` when that names another segment.
   */
  const one =
    <A, E>(
      at: number,
      find: (t: TrendsOf, slug: string) => Effect.Effect<A, E>,
      context: (found: A | null) => RouterContext,
      canonical?: (found: A, slug: string) => string | undefined
    ) =>
    async (request: Request) => {
      const url = new URL(request.url);
      const slug = url.pathname.split('/')[at] ?? '';
      const found = await runtime.runPromise(
        Effect.flatMap(HiringTrendsService, (t) =>
          find(t, slug).pipe(Effect.orElseSucceed(() => null))
        )
      );
      const moved = found ? canonical?.(found, slug) : undefined;
      if (moved !== undefined) {
        const parts = url.pathname.split('/');
        parts[at] = moved;
        // A path, not a URL: behind the proxy the request reads http://.
        return new Response(null, {
          status: 301,
          headers: { location: parts.join('/') + url.search },
        });
      }
      const page = await render(request, context(found));
      return found
        ? page
        : new Response(page.body, { status: 404, headers: page.headers });
    };

  // One page a skill: "/jobs/trends/gpus", "/Python" or "/golang" moves
  // to the skill's own slug, as the sitemap and links give it. Compared as
  // slugs: a key with a hyphen ("ci-cd") never equals its name read back
  // from the slug ("ci cd"), and /jobs/trends/ci-cd redirected to itself.
  const skill = one(
    3,
    (t, slug) => t.skill(slug),
    (skillTrend) => ({ skillTrend }),
    (trend, slug) =>
      slug === skillSlug(trend.key) ? undefined : skillSlug(trend.key)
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
