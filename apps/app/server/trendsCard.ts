import {
  countryCardHtml,
  HiringTrendsService,
  industryCardHtml,
  monthCardHtml,
  skillCardHtml,
  TRENDS_CARD,
  trendsCardHtml,
} from '@repo/hiring-trends';
import { ResumePdf } from '@repo/resume-pdf';
import { Effect, type Layer, ManagedRuntime } from 'effect';
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * /jobs/trends's link-preview card, and each skill, industry, country and
 * month page's. Not under
 * /_card/<name>.png, which is a username's card: "hiring" can't be a
 * username with a slash after it.
 */
export const trendsCardPath = '/_card/hiring/trends.png';
export const skillCardPath = '/_card/hiring/skills/:file{[^/]+\\.png}';
export const industryCardPath = '/_card/hiring/industries/:file{[^/]+\\.png}';
export const countryCardPath = '/_card/hiring/countries/:file{[^/]+\\.png}';
export const monthCardPath = '/_card/hiring/months/:file{[^/]+\\.png}';

const PNG = {
  'content-type': 'image/png',
  'cache-control': 'public, max-age=3600, stale-while-revalidate=86400',
  'x-content-type-options': 'nosniff',
};

/**
 * Draws trends cards with Chromium (as resume cards, ./cards.ts), once per
 * distinct card, kept by a hash of its HTML: the numbers change monthly,
 * so nearly every fetch is a file read.
 */
export function createTrendsCard<E>(
  services: Layer.Layer<HiringTrendsService | ResumePdf, E>,
  options: { cacheDir: string; memoMap?: Layer.MemoMap }
) {
  const runtime = ManagedRuntime.make(services, options);
  const ready = mkdir(options.cacheDir, { recursive: true });

  const draw = (html: string) =>
    Effect.gen(function* () {
      const key = createHash('sha256').update(html).digest('hex');
      const file = join(options.cacheDir, `trends-${key}.png`);
      const cached = yield* Effect.promise(() =>
        readFile(file).catch(() => undefined)
      );
      if (cached) return new Uint8Array(cached);
      const drawn = yield* (yield* ResumePdf).snapshot(html, TRENDS_CARD);
      yield* Effect.promise(async () => {
        await ready;
        const temp = `${file}.${process.pid}.tmp`;
        await writeFile(temp, drawn);
        await rename(temp, file);
      }).pipe(Effect.ignore);
      return drawn;
    });

  const respond = async (
    card: Effect.Effect<
      Uint8Array | undefined,
      unknown,
      HiringTrendsService | ResumePdf
    >
  ) => {
    const image = await runtime.runPromise(
      card.pipe(Effect.orElseSucceed(() => undefined))
    );
    return image
      ? new Response(new Uint8Array(image), { headers: PNG })
      : new Response(null, {
          status: 302,
          headers: {
            location: '/og.png',
            'cache-control': 'public, max-age=600',
          },
        });
  };

  const overview = () =>
    respond(
      Effect.gen(function* () {
        const html = trendsCardHtml(
          yield* (yield* HiringTrendsService).overview
        );
        return html ? yield* draw(html) : undefined;
      })
    );

  const skill = (request: Request) => {
    const file = new URL(request.url).pathname.split('/').pop() ?? '';
    const slug = file.replace(/\.png$/, '');
    return respond(
      Effect.gen(function* () {
        const service = yield* HiringTrendsService;
        const trend = yield* service.skill(slug);
        const complete = (yield* service.overview).months.filter(
          (m) => m.complete
        );
        const through = complete[complete.length - 1]?.month;
        return yield* draw(
          skillCardHtml(trend, `/jobs/trends/${slug}`, through)
        );
      })
    );
  };

  const industry = (request: Request) => {
    const file = new URL(request.url).pathname.split('/').pop() ?? '';
    const slug = file.replace(/\.png$/, '');
    return respond(
      Effect.gen(function* () {
        const trend = yield* (yield* HiringTrendsService).industry(slug);
        return yield* draw(
          industryCardHtml(trend, `/jobs/trends/industries/${slug}`)
        );
      })
    );
  };

  const country = (request: Request) => {
    const file = new URL(request.url).pathname.split('/').pop() ?? '';
    const slug = file.replace(/\.png$/, '');
    return respond(
      Effect.gen(function* () {
        const trend = yield* (yield* HiringTrendsService).country(slug);
        return yield* draw(
          countryCardHtml(trend, `/jobs/trends/countries/${slug}`)
        );
      })
    );
  };

  const month = (request: Request) => {
    const file = new URL(request.url).pathname.split('/').pop() ?? '';
    const slug = file.replace(/\.png$/, '');
    return respond(
      Effect.gen(function* () {
        const page = yield* (yield* HiringTrendsService).month(slug);
        return yield* draw(monthCardHtml(page, `/jobs/trends/months/${slug}`));
      })
    );
  };

  return {
    overview,
    skill,
    industry,
    country,
    month,
    dispose: () => runtime.dispose(),
  };
}

/** The cards' paths with their handlers, for the server's routes. */
export const trendsCardRoutes = (
  cards: ReturnType<typeof createTrendsCard>
) => [
  { path: trendsCardPath, fetch: () => cards.overview() },
  { path: skillCardPath, fetch: cards.skill },
  { path: industryCardPath, fetch: cards.industry },
  { path: countryCardPath, fetch: cards.country },
  { path: monthCardPath, fetch: cards.month },
];
