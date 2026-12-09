import type { HiringMonth, HiringTrends } from '@repo/api';
import { companySlug, skillName } from '@repo/jobs';
import { companyKey, type TrendPost } from './post';
import type { SeekerPost } from './supply';

/** Skills listed for a month: the rest are in the API's overview. */
export const MONTH_SKILLS = 20;

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Posts by the same day, on average over the last six complete months. */
const paceBefore = (months: HiringTrends['months']): number | null => {
  const before = months.filter((m) => m.complete).slice(-6);
  return before.length
    ? Math.round(before.reduce((sum, m) => sum + m.early, 0) / before.length)
    : null;
};

/**
 * Seekers read by the same day this month and, on average, in the six
 * complete months before. Null when those months have none read.
 */
const seekersBefore = (
  seekers: ReadonlyArray<SeekerPost>,
  months: HiringTrends['months'],
  month: string,
  day: number
): HiringMonth['seekersPace'] => {
  const before = months.filter((m) => m.complete).slice(-6);
  const by = (m: string) =>
    seekers.filter((s) => s.month === m && s.day < day).length;
  const counts = before.map((m) => by(m.month));
  if (!counts.length || counts.some((n) => n === 0)) return null;
  const usual = Math.round(counts.reduce((a, b) => a + b, 0) / counts.length);
  return { now: by(month), usual };
};

/** Everyone who posted in each "Who wants to be hired?" thread, if counted. */
const threadSeekers = (
  m: HiringTrends['months'][number],
  history: HiringTrends['history']
) => ({
  ...m,
  seekers: history.find((h) => h.month === m.month)?.seekers ?? m.seekers,
});

/** Skill keys to the share of `posts` naming each. */
const shares = (posts: ReadonlyArray<TrendPost>) => {
  const counts = new Map<string, number>();
  for (const p of posts)
    for (const k of p.skills) counts.set(k, (counts.get(k) ?? 0) + 1);
  return counts;
};

/** Every company in the month, by how it's usually written, most posts first. */
const companiesOf = (posts: ReadonlyArray<TrendPost>) => {
  const byKey = new Map<
    string,
    { name: string; posts: number; live: boolean }
  >();
  for (const p of posts) {
    const key = companyKey(p.company);
    if (!key) continue;
    const c = byKey.get(key) ?? { name: p.company, posts: 0, live: false };
    c.posts += 1;
    // Its page shows posts still listed: name it by one of those.
    if (!p.removed && !c.live)
      Object.assign(c, { name: p.company, live: true });
    byKey.set(key, c);
  }
  return [...byKey.values()]
    .sort((a, b) => b.posts - a.posts || a.name.localeCompare(b.name, 'en'))
    .map((c) => ({
      name: c.name,
      posts: c.posts,
      slug: c.live && companySlug(c.name) ? companySlug(c.name) : null,
    }));
};

/**
 * One month's thread from the posts read in full: its figures (as the
 * overview counts them) against the month before, the skills asked for and
 * every company. Undefined for a month that wasn't read. Thread links are
 * the caller's (they come from the database).
 */
export function hiringMonth(
  posts: ReadonlyArray<TrendPost>,
  overview: HiringTrends,
  month: string,
  tracked: (key: string) => boolean,
  names: ReadonlyMap<string, string>,
  seekers: ReadonlyArray<SeekerPost> = []
): Omit<HiringMonth, 'hiringThread' | 'seekersThread'> | undefined {
  if (!MONTH.test(month)) return undefined;
  const at = overview.months.findIndex((m) => m.month === month);
  const read = overview.months[at];
  if (!read) return undefined;
  const figures = threadSeekers(read, overview.history);
  const prior = overview.months[at - 1];
  const previous = prior ? threadSeekers(prior, overview.history) : null;
  const earlier = overview.months.slice(0, at);
  const these = posts.filter((p) => p.month === month);
  const now = shares(these);
  const last = previous ? posts.filter((p) => p.month === previous.month) : [];
  const before = last.length > 0 ? shares(last) : null;
  const skills = [...now]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en'))
    .slice(0, MONTH_SKILLS)
    .map(([key, n]) => ({
      key,
      name: names.get(key) ?? skillName(key),
      posts: n,
      share: these.length ? n / these.length : 0,
      before: before ? (before.get(key) ?? 0) / last.length : null,
      tracked: tracked(key),
    }));
  return {
    month,
    figures,
    previous,
    older: previous?.month ?? null,
    newer: overview.months[at + 1]?.month ?? null,
    day: figures.complete ? null : overview.asOfDay,
    pace: figures.complete ? null : paceBefore(earlier),
    seekersPace: figures.complete
      ? null
      : seekersBefore(seekers, earlier, month, overview.asOfDay),
    skills,
    companies: companiesOf(these),
  };
}
