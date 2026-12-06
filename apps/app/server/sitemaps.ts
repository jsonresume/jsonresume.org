import { Explore } from '@repo/explore';
import {
  HiringTrendsService,
  countrySlug,
  industrySlug,
  skillSlug,
} from '@repo/hiring-trends';
import { companySlug, JobBoard } from '@repo/jobs';
import { chunk, sitemapIndex, urlSet } from '@repo/server/sitemap';
import { Effect, type Layer, ManagedRuntime } from 'effect';

/**
 * The prerendered pages' sitemap, written by scripts/prerender.ts (static
 * pages, docs, blog posts, /jobs and /explore).
 */
export const pagesSitemap = '/sitemap-pages.xml';

/** Hono path patterns: the index, and the live sitemaps it names. */
export const sitemapPath = '/sitemap.xml';
export const liveSitemapPath = '/:file{sitemap-(?:jobs|resumes-[0-9]+)\\.xml}';

const xml = (body: string) =>
  new Response(body, {
    headers: {
      'content-type': 'application/xml; charset=utf-8',
      // Explore's index is rebuilt every ten minutes, jobs every two hours.
      'cache-control': 'public, max-age=3600',
    },
  });

/**
 * /sitemap.xml, an index of: the prerendered and live pages (/jobs/trends
 * among them), every open job (/jobs/:id) and hiring company
 * (/jobs/companies/:slug), each skill's trends (/jobs/trends/:skill) and
 * industry's (/jobs/trends/industries/:industry), country's
 * (/jobs/trends/countries/:country) and month's (/jobs/trends/months/:month), and every resume Explore
 * lists (/@username), in files of at most 40,000. Resumes that opted out of
 * Explore are left out.
 */
export function createSitemaps<E>(
  site: string,
  services: Layer.Layer<Explore | JobBoard | HiringTrendsService, E>,
  options: { memoMap?: Layer.MemoMap } = {}
) {
  const runtime = ManagedRuntime.make(services, options);

  const resumes = Effect.gen(function* () {
    const listings = yield* (yield* Explore).listings;
    // Sorted, so each file keeps the same people from one hour to the next.
    return chunk(
      [...listings]
        .sort((a, b) => (a.username < b.username ? -1 : 1))
        .map((l) => ({ path: `/@${l.username}`, lastmod: l.updatedAt }))
    );
  });
  const jobs = Effect.gen(function* () {
    const board = yield* (yield* JobBoard).board;
    const service = yield* HiringTrendsService;
    const trends = yield* service.overview;
    const skills = yield* service.skillKeys;
    const industries = yield* service.industryKeys;
    const countries = yield* service.countryCodes;
    const months = yield* service.months;
    // Newest first, so a company's first job gives its lastmod.
    const companies = new Map<string, string>();
    for (const job of board.jobs) {
      const slug = companySlug(job.company);
      if (slug && !companies.has(slug)) companies.set(slug, job.postedAt);
    }
    return [
      ...board.jobs.map((job) => ({
        path: `/jobs/${job.id}`,
        lastmod: job.postedAt,
      })),
      ...[...companies].map(([slug, lastmod]) => ({
        path: `/jobs/companies/${slug}`,
        lastmod,
      })),
      ...skills.map((key) => ({
        path: `/jobs/trends/${skillSlug(key)}`,
        lastmod: trends.updatedAt,
      })),
      ...industries.map((key) => ({
        path: `/jobs/trends/industries/${industrySlug(key)}`,
        lastmod: trends.updatedAt,
      })),
      ...countries.map((code) => ({
        path: `/jobs/trends/countries/${countrySlug(code)}`,
        lastmod: trends.updatedAt,
      })),
      ...months.map((month) => ({
        path: `/jobs/trends/months/${month}`,
        lastmod: trends.updatedAt,
      })),
    ];
  });

  const index = async () => {
    const files = await runtime.runPromise(resumes);
    return xml(
      sitemapIndex(site, [
        { path: pagesSitemap },
        { path: '/sitemap-jobs.xml' },
        ...files.map((_, i) => ({ path: `/sitemap-resumes-${i + 1}.xml` })),
      ])
    );
  };

  const file = async (request: Request) => {
    const name = new URL(request.url).pathname;
    if (name === '/sitemap-jobs.xml')
      return xml(urlSet(site, await runtime.runPromise(jobs)));
    const page = Number(/resumes-([0-9]+)/.exec(name)?.[1] ?? 0);
    const files = await runtime.runPromise(resumes);
    const entries = files[page - 1];
    return entries ? xml(urlSet(site, entries)) : undefined;
  };

  return { index, file, dispose: () => runtime.dispose() };
}
