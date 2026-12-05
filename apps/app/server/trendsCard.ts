import {
  HiringTrendsService,
  TRENDS_CARD,
  trendsCardHtml,
} from '@repo/hiring-trends';
import { ResumePdf } from '@repo/resume-pdf';
import { Effect, type Layer, ManagedRuntime } from 'effect';
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * /jobs/trends's link-preview card. Not under /_card/<name>.png, which is
 * a username's card: "hiring" can't be a username with a slash after it.
 */
export const trendsCardPath = '/_card/hiring/trends.png';

/**
 * Draws the trends card with Chromium (as resume cards, ./cards.ts), once
 * per distinct card: the numbers change monthly, the thread in progress
 * isn't on it, so nearly every fetch is a file read.
 */
export function createTrendsCard<E>(
  services: Layer.Layer<HiringTrendsService | ResumePdf, E>,
  options: { cacheDir: string; memoMap?: Layer.MemoMap }
) {
  const runtime = ManagedRuntime.make(services, options);
  const ready = mkdir(options.cacheDir, { recursive: true });

  const png = Effect.gen(function* () {
    const trends = yield* (yield* HiringTrendsService).overview;
    const html = trendsCardHtml(trends);
    if (!html) return undefined;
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
  }).pipe(Effect.orElseSucceed(() => undefined));

  const fetch = async (): Promise<Response> => {
    const image = await runtime.runPromise(png);
    if (!image)
      return new Response(null, {
        status: 302,
        headers: {
          location: '/og.png',
          'cache-control': 'public, max-age=600',
        },
      });
    return new Response(new Uint8Array(image), {
      headers: {
        'content-type': 'image/png',
        'cache-control': 'public, max-age=3600, stale-while-revalidate=86400',
        'x-content-type-options': 'nosniff',
      },
    });
  };

  return { fetch, dispose: () => runtime.dispose() };
}
