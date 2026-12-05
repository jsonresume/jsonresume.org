import type { MonthTrend } from '@repo/api';
import {
  companyKey,
  monthRange,
  payOf,
  payStats,
  remoteMix,
  type TrendPost,
} from './post';

/** Months before "new company" means anything: everyone is new at first. */
const HISTORY_MONTHS = 6;

export const byMonth = (posts: ReadonlyArray<TrendPost>) => {
  const months = new Map<string, TrendPost[]>();
  for (const post of posts) {
    const list = months.get(post.month);
    if (list) list.push(post);
    else months.set(post.month, [post]);
  }
  return months;
};

/**
 * Each imported thread's figures, oldest first. `asOfDay` is how long the
 * newest thread has been open: every month's `early` counts its posts by
 * that day, so a month in progress compares like for like.
 */
export function monthTrends(
  posts: ReadonlyArray<TrendPost>,
  asOfDay: number,
  seekers: ReadonlyMap<string, number> = new Map()
): { months: MonthTrend[]; gaps: string[] } {
  const grouped = byMonth(posts);
  const present = [...grouped.keys()].sort();
  const first = present[0];
  const last = present[present.length - 1];
  if (first === undefined || last === undefined)
    return { months: [], gaps: [] };
  const seen = new Set<string>();
  const months: MonthTrend[] = [];
  for (const [index, month] of present.entries()) {
    const list = grouped.get(month) ?? [];
    const companies = new Set(
      list.map((p) => companyKey(p.company)).filter((k) => k !== '')
    );
    const fresh = [...companies].filter((k) => !seen.has(k)).length;
    for (const key of companies) seen.add(key);
    const pay = list.map(payOf).filter((v): v is number => v !== null);
    months.push({
      month,
      posts: list.length,
      early: list.filter((p) => p.day < asOfDay).length,
      companies: companies.size,
      newCompanies: index >= HISTORY_MONTHS ? fresh : null,
      remote: remoteMix(list),
      payStated: pay.length,
      payMedian: payStats(pay, 5)?.median ?? null,
      visa: list.filter((p) => p.visa === 'yes').length,
      complete: month !== last || asOfDay >= 30,
      seekers: seekers.get(month) ?? null,
    });
  }
  const gaps = monthRange(first, last).filter((m) => !grouped.has(m));
  return { months, gaps };
}

/** The last `count` complete months with posts, oldest first. */
export const recentMonths = (
  months: ReadonlyArray<MonthTrend>,
  count: number
) =>
  months
    .filter((m) => m.complete)
    .slice(-count)
    .map((m) => m.month);
