import type { CountryTrend, MonthTrend } from '@repo/api';
import { skillName } from '@repo/jobs';
import { companiesOf } from './companies';
import { payOf, payStats, remoteMix, type TrendPost } from './post';
import { openIn } from './regions';
import { skillCounts } from './skills';
import { CATEGORIES, seekerSkillCounts, type SeekerPost } from './supply';

const SKILLS = 15;
/**
 * Skills asked by fewer posts (or listed by fewer people) are left out, as
 * are kinds of work ("AI", "APIs"): posts name them where people list the
 * tools, so the two sides can't be compared (see supply's CATEGORIES).
 */
const MIN_SKILL = 3;

export type Reach = 'local' | 'remote' | 'anywhere' | null;

/** How a post is open to someone in the country, each post one way. */
export const reachOf = (post: TrendPost, code: string): Reach => {
  if (post.countryCode === code) return 'local';
  if (post.remote === 'remote_global') return 'anywhere';
  if (post.remote === 'remote_region' && openIn(post.remoteRegions ?? [], code))
    return 'remote';
  return null;
};

const pays = (posts: ReadonlyArray<TrendPost>) =>
  posts.map(payOf).filter((v): v is number => v !== null);

/** Of those who said yes or no, the share who said yes. */
const yesShare = (answers: ReadonlyArray<string>) => {
  const said = answers.filter((a) => a === 'yes' || a === 'no');
  return said.length > 0
    ? said.filter((a) => a === 'yes').length / said.length
    : null;
};

/**
 * One country over the window's months: the job posts open to someone
 * there against the people there seeking work, with the skills each side
 * names. Months are those of the trends, so gaps match the overview.
 */
export function countryTrend(
  posts: ReadonlyArray<TrendPost>,
  seekers: ReadonlyArray<SeekerPost>,
  code: string,
  name: string,
  months: ReadonlyArray<MonthTrend>,
  window: ReadonlyArray<string>,
  tracked: (key: string) => boolean
): CountryTrend | undefined {
  const from = window[0];
  const to = window[window.length - 1];
  if (!from || !to) return undefined;
  const inWindow = new Set(window);
  const current = posts.filter((p) => inWindow.has(p.month));
  const by = { local: [], remote: [], anywhere: [] } as Record<
    'local' | 'remote' | 'anywhere',
    TrendPost[]
  >;
  for (const post of current) {
    const reach = reachOf(post, code);
    if (reach) by[reach].push(post);
  }
  const open = [...by.local, ...by.remote, ...by.anywhere];
  const people = seekers.filter(
    (s) => s.country === code && inWindow.has(s.month)
  );
  const askedCounts = skillCounts(open);
  const offeredCounts = seekerSkillCounts(people);
  const skill = (key: string) => ({
    key,
    name: skillName(key),
    asked: open.length > 0 ? (askedCounts.get(key) ?? 0) / open.length : 0,
    offered:
      people.length > 0 ? (offeredCounts.get(key) ?? 0) / people.length : 0,
    tracked: tracked(key),
  });
  const top = (counts: ReadonlyMap<string, number>) =>
    [...counts]
      .filter(([key, n]) => n >= MIN_SKILL && !CATEGORIES.has(key))
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en'))
      .slice(0, SKILLS)
      .map(([key]) => skill(key));
  const remotePosts = [...by.remote, ...by.anywhere];
  return {
    code,
    name,
    from,
    to,
    posts: current.length,
    local: by.local.length,
    remote: by.remote.length,
    anywhere: by.anywhere.length,
    open: open.length,
    seekers: people.length,
    wouldRelocate: yesShare(people.map((s) => s.relocate)),
    months: months.map(({ month, complete }) => {
      const these = posts.filter((p) => p.month === month);
      return {
        month,
        open: these.filter((p) => reachOf(p, code) !== null).length,
        local: these.filter((p) => p.countryCode === code).length,
        seekers: seekers.filter((s) => s.month === month && s.country === code)
          .length,
        complete,
      };
    }),
    localMix: remoteMix(by.local),
    localPay: payStats(pays(by.local)),
    remotePay: payStats(pays(remotePosts)),
    asked: top(askedCounts),
    offered: top(offeredCounts),
    companies: companiesOf(by.local),
  };
}
