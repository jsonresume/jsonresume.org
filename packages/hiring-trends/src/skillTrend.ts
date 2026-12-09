import { type MentionYear, skillMentionYears } from './mentionYears';
import { type SeekerYear, seekerYears, skillSeekerYears } from './seekerYears';
import type { SkillTrend } from '@repo/api';
import { Seniority } from '@repo/api';
import { skillName } from '@repo/jobs';
import { byMonth, monthTrends, recentMonths } from './months';
import { WINDOW_MONTHS } from './overview';
import { companyKey, payOf, payStats, remoteMix, type TrendPost } from './post';
import { MIN_POSTS, skillShares, yearBefore } from './skills';
import {
  seekerMonths,
  seekerSkillCounts,
  supplyOf,
  type SeekerPost,
} from './supply';

export { MIN_POSTS } from './skills';
const PAY_MONTHS = 12;

const pays = (posts: ReadonlyArray<TrendPost>) =>
  posts.map(payOf).filter((v): v is number => v !== null);

/** One skill across the threads: /jobs/trends/:skill. */
export function skillTrend(
  posts: ReadonlyArray<TrendPost>,
  key: string,
  asOfDay: number,
  resumes: number,
  seekers: ReadonlyArray<SeekerPost> = [],
  years: ReadonlyArray<SeekerYear> = seekerYears(seekers),
  /** Whether a skill has a page: only those are listed alongside, as links. */
  tracked: (key: string) => boolean = () => true,
  /** Posts naming each skill by year, back to 2011 (mentions.ts). */
  mentions: ReadonlyArray<MentionYear> = []
): SkillTrend | undefined {
  const asking = posts.filter((p) => p.skills.includes(key));
  if (asking.length < MIN_POSTS) return undefined;
  const perMonth = seekerMonths(seekers);
  const { months } = monthTrends(posts, asOfDay, perMonth);
  const all = byMonth(posts);
  const mine = byMonth(asking);
  const window = recentMonths(months, WINDOW_MONTHS);
  const inWindow = new Set(window);
  const now = posts.filter((p) => inWindow.has(p.month));
  const mineNow = asking.filter((p) => inWindow.has(p.month));
  const before = yearBefore(window, new Set(all.keys()));
  const beforeSet = new Set(before ?? []);
  const shares = skillShares(
    now,
    before && posts.filter((p) => beforeSet.has(p.month)),
    0
  );
  const current = shares.find((s) => s.key === key) ?? {
    key,
    name: skillName(key),
    posts: 0,
    share: 0,
    before: null,
  };
  const seekersListing = new Map<string, number>();
  for (const s of seekers)
    if (s.skills.includes(key))
      seekersListing.set(s.month, (seekersListing.get(s.month) ?? 0) + 1);
  const seekersInWindow = seekers.filter((s) => inWindow.has(s.month));
  const payWindow = new Set(recentMonths(months, PAY_MONTHS));
  const companies = new Map<string, { name: string; posts: number }>();
  for (const p of mineNow) {
    const k = companyKey(p.company);
    if (!k) continue;
    const seen = companies.get(k);
    companies.set(k, {
      name: seen?.name ?? p.company,
      posts: (seen?.posts ?? 0) + 1,
    });
  }
  return {
    key,
    name: skillName(key),
    months: months.map(({ month, complete }) => {
      const n = mine.get(month)?.length ?? 0;
      const total = all.get(month)?.length ?? 0;
      const offered = perMonth.get(month);
      return {
        month,
        posts: n,
        share: total > 0 ? n / total : 0,
        seekers:
          offered === undefined
            ? null
            : (seekersListing.get(month) ?? 0) / Math.max(offered, 1),
        complete,
      };
    }),
    window: {
      from: window[0] ?? '',
      to: window[window.length - 1] ?? '',
      posts: now.length,
    },
    current,
    supply:
      seekersInWindow.length > 0
        ? supplyOf(key, mineNow.length, seekerSkillCounts(seekersInWindow))
        : null,
    pay: payStats(pays(asking.filter((p) => payWindow.has(p.month)))),
    allPay: payStats(pays(posts.filter((p) => payWindow.has(p.month)))),
    remote: remoteMix(asking),
    seniority: Seniority.literals
      .filter((s) => s !== 'unspecified')
      .map((seniority) => ({
        seniority,
        posts: asking.filter((p) => p.seniority === seniority).length,
      })),
    together: skillShares(mineNow, undefined, 3)
      .filter((s) => s.key !== key && tracked(s.key))
      .slice(0, 12),
    companies: [...companies.values()]
      .sort((a, b) => b.posts - a.posts || a.name.localeCompare(b.name, 'en'))
      .slice(0, 20),
    resumes,
    seekerYears: skillSeekerYears(years, key),
    mentionYears: skillMentionYears(mentions, key),
  };
}
