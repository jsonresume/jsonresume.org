import type { CountryReach } from '@repo/api';
import { reachOf } from './countryTrend';
import type { TrendPost } from './post';
import type { SeekerPost } from './supply';

/** Countries with fewer people seeking work in the window are left out. */
export const MIN_REACH_SEEKERS = 20;
const COUNTRIES = 15;

/**
 * For each country people seek work from, the job posts open to them:
 * based there, remote and open to its region, or remote and open anywhere.
 * Most people seeking work first.
 */
export function countryReach(
  posts: ReadonlyArray<TrendPost>,
  seekers: ReadonlyArray<SeekerPost>
): CountryReach[] {
  const counts = new Map<string, number>();
  for (const s of seekers)
    if (s.country) counts.set(s.country, (counts.get(s.country) ?? 0) + 1);
  return [...counts]
    .filter(([, n]) => n >= MIN_REACH_SEEKERS)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en'))
    .slice(0, COUNTRIES)
    .map(([code, n]) => {
      const reach = { local: 0, remote: 0, anywhere: 0 };
      for (const post of posts) {
        const r = reachOf(post, code);
        if (r) reach[r] += 1;
      }
      return {
        code,
        seekers: n,
        ...reach,
        open: reach.local + reach.remote + reach.anywhere,
      };
    });
}
