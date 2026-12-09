import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The homepage hero test (goal M9: 33% of landings on / click anything, and
 * 79% of those who don't never scroll past the hero). Odd UTC days serve
 * hero B, even days A, so both see the same weekdays and the same holiday
 * weeks; the page carries both and shows one by <html data-hero>, so nothing
 * shifts. home_hero_seen says which a visit saw. Ends on its own.
 */
export const HOME_TEST_ENDS = Date.UTC(2027, 0, 7);
const DAY = 86_400_000;

export type Hero = 'a' | 'b';

export const heroFor = (now: number): Hero =>
  now < HOME_TEST_ENDS && Math.floor(now / DAY) % 2 === 1 ? 'b' : 'a';

/** The prerendered homepage, marked to show hero B. */
export const withHeroB = (html: string) =>
  html.replace(/<html(?=[\s>])/, '<html data-hero="b"');

/**
 * `/` on hero B's days; A's days (and after the test) fall through to the
 * prerendered file as ever.
 */
export const homeTestRoute = (clientDir: string, now = () => Date.now()) => {
  const page = withHeroB(readFileSync(join(clientDir, 'index.html'), 'utf8'));
  return {
    path: '/',
    fetch: async (_request: Request): Promise<Response | undefined> =>
      heroFor(now()) === 'b'
        ? new Response(page, {
            headers: {
              'content-type': 'text/html; charset=UTF-8',
              'cache-control': 'public, max-age=0, must-revalidate',
            },
          })
        : undefined,
  };
};
