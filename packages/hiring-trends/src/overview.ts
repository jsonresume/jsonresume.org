import type { HiringTrends, PayBand } from '@repo/api';
import { Seniority } from '@repo/api';
import { Schema } from 'effect';
import { industries } from './industries';
import { countryPages } from './countries';
import { mentionsSince } from './mentionsSince';
import type { MentionYear } from './mentionYears';
import { countryReach } from './reach';
import { monthTrends, recentMonths } from './months';
import { payOf, payStats, type TrendPost } from './post';
import { seekersSince } from './seekersSince';
import { seekerYears } from './seekerYears';
import {
  MIN_POSTS,
  movers,
  skillCounts,
  skillShares,
  yearBefore,
} from './skills';
import { seekerMonths, skillSupply, type SeekerPost } from './supply';

const isSeniority = Schema.is(Seniority);
/** The figures below describe this many recent complete months. */
export const WINDOW_MONTHS = 3;
/** Pay needs more posts: the last six complete months. */
const PAY_MONTHS = 6;

const inMonths = (
  posts: ReadonlyArray<TrendPost>,
  months: ReadonlyArray<string>
) => {
  const set = new Set(months);
  return posts.filter((p) => set.has(p.month));
};

/** Stated pay by level, where at least ten posts state it. */
export function payBands(posts: ReadonlyArray<TrendPost>): PayBand[] {
  const levels = new Map<string, number[]>();
  for (const post of posts) {
    const pay = payOf(post);
    if (pay === null || !isSeniority(post.seniority)) continue;
    if (post.seniority === 'unspecified') continue;
    levels.set(post.seniority, [...(levels.get(post.seniority) ?? []), pay]);
  }
  return Seniority.literals.flatMap((seniority) => {
    const stats = payStats(levels.get(seniority) ?? []);
    return stats ? [{ seniority, ...stats }] : [];
  });
}

/** Countries named by the window's posts: the top dozen. */
const places = (posts: ReadonlyArray<TrendPost>) => {
  const counts = new Map<string, number>();
  for (const p of posts)
    if (p.countryCode)
      counts.set(p.countryCode, (counts.get(p.countryCode) ?? 0) + 1);
  const named = [...counts.values()].reduce((a, b) => a + b, 0);
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([code, n]) => ({ code, posts: n, share: named > 0 ? n / named : 0 }));
};

/** The market from every imported thread: what /jobs/trends shows. */
export function hiringTrends(
  posts: ReadonlyArray<TrendPost>,
  asOfDay: number,
  now: Date,
  seekers: ReadonlyArray<SeekerPost> = [],
  history: HiringTrends['history'] = [],
  mentions: ReadonlyArray<MentionYear> = []
): HiringTrends {
  const { months, gaps } = monthTrends(posts, asOfDay, seekerMonths(seekers));
  const window = recentMonths(months, WINDOW_MONTHS);
  const present = new Set(months.map((m) => m.month));
  const before = yearBefore(window, present);
  const current = inMonths(posts, window);
  const windowSeekers = seekers.filter((s) => window.includes(s.month));
  const shares = skillShares(current, before && inMonths(posts, before));
  const tracked = new Set(
    [...skillCounts(posts)]
      .filter(([, n]) => n >= MIN_POSTS)
      .map(([key]) => key)
  );
  return {
    updatedAt: now.toISOString(),
    firstMonth: months[0]?.month ?? '',
    asOfDay,
    months,
    gaps,
    window: {
      from: window[0] ?? '',
      to: window[window.length - 1] ?? '',
      posts: current.length,
    },
    skills: shares.slice(0, 40),
    rising: movers(shares, 1),
    falling: movers(shares, -1),
    pay: payBands(inMonths(posts, recentMonths(months, PAY_MONTHS))),
    history,
    supply: skillSupply(current, windowSeekers),
    places: places(current),
    reach: countryReach(current, windowSeekers),
    countries: countryPages(current, windowSeekers),
    seekersSince: seekersSince(seekerYears(seekers), tracked),
    industries: industries(posts, window, (key) => tracked.has(key)),
    mentionsSince: mentionsSince(mentions, tracked),
  };
}
