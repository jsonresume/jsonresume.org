import {
  CompanyStage,
  type IndustryTrend,
  type MonthTrend,
  Sector,
  sectorLabels,
  Seniority,
} from '@repo/api';
import { Schema } from 'effect';
import { readMonths } from './industries';
import { companyKey, payOf, payStats, remoteMix, type TrendPost } from './post';
import { skillShares } from './skills';

const SKILLS = 15;
const COMPANIES = 20;

const pays = (posts: ReadonlyArray<TrendPost>) =>
  posts.map(payOf).filter((v): v is number => v !== null);

const said = (p: TrendPost) => (p.sectors?.length ?? 0) > 0;

const companiesOf = (posts: ReadonlyArray<TrendPost>) => {
  const companies = new Map<string, { name: string; posts: number }>();
  for (const p of posts) {
    const k = companyKey(p.company);
    if (!k) continue;
    const seen = companies.get(k);
    companies.set(k, {
      name: seen?.name ?? p.company,
      posts: (seen?.posts ?? 0) + 1,
    });
  }
  return [...companies.values()]
    .sort((a, b) => b.posts - a.posts || a.name.localeCompare(b.name))
    .slice(0, COMPANIES);
};

/**
 * One industry: its share of posts in each month read for it, and over
 * the window's read months its remote mix, pay against every post, levels,
 * company stages, the skills it asks for and who is hiring. Undefined when
 * no month in the window has been read.
 */
export function industryTrend(
  posts: ReadonlyArray<TrendPost>,
  key: Sector,
  months: ReadonlyArray<MonthTrend>,
  window: ReadonlyArray<string>,
  tracked: (key: string) => boolean
): IndustryTrend | undefined {
  const read = readMonths(posts, window);
  const from = read[0];
  const to = read[read.length - 1];
  if (!from || !to) return undefined;
  const inRead = new Set(read);
  const base = posts.filter((p) => inRead.has(p.month) && said(p));
  const mine = base.filter((p) => p.sectors?.includes(key));
  const overall = new Map(
    skillShares(base, undefined, 0).map((s) => [s.key, s.share])
  );
  const series = new Set(
    readMonths(
      posts,
      months.map((m) => m.month)
    )
  );
  return {
    key,
    name: sectorLabels[key],
    months: months
      .filter((m) => series.has(m.month))
      .map(({ month, complete }) => {
        const all = posts.filter((p) => p.month === month && said(p));
        const n = all.filter((p) => p.sectors?.includes(key)).length;
        return {
          month,
          posts: n,
          share: all.length > 0 ? n / all.length : 0,
          complete,
        };
      }),
    from,
    to,
    posts: mine.length,
    share: base.length > 0 ? mine.length / base.length : 0,
    remote: remoteMix(mine),
    pay: payStats(pays(mine)),
    allPay: payStats(pays(base)),
    seniority: Seniority.literals
      .filter((s) => s !== 'unspecified')
      .map((seniority) => ({
        seniority,
        posts: mine.filter((p) => p.seniority === seniority).length,
      })),
    stages: CompanyStage.literals
      .filter((s) => s !== 'unspecified')
      .map((stage) => ({
        stage,
        posts: mine.filter((p) => p.stage === stage).length,
      })),
    skills: skillShares(mine, undefined, 3)
      .slice(0, SKILLS)
      .map((s) => ({
        key: s.key,
        name: s.name,
        posts: s.posts,
        share: s.share,
        overall: overall.get(s.key) ?? 0,
        tracked: tracked(s.key),
      })),
    companies: companiesOf(mine),
  };
}

const isSector = Schema.is(Sector);

/**
 * The industry a path or a person means: its slug or key
 * ("developer-tools"), its name ("Fintech"), or the start of one ("AI",
 * "crypto") when only one industry starts that way.
 */
export const industryKeyOf = (input: string): Sector | undefined => {
  const text = input.trim().toLowerCase();
  const key = text.replace(/[\s-]+/g, '_');
  if (isSector(key)) return key;
  const entries = Object.entries(sectorLabels).flatMap(([k, label]) =>
    isSector(k) ? [{ key: k, label: label.toLowerCase() }] : []
  );
  const exact = entries.find((e) => e.label === text);
  if (exact) return exact.key;
  const starts = entries.filter(
    (e) =>
      text.length > 1 && (e.label.startsWith(text) || e.key.startsWith(key))
  );
  return starts.length === 1 ? starts[0]?.key : undefined;
};
