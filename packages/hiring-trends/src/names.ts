import type {
  CountryTrend,
  HiringTrends,
  IndustryTrend,
  SeekerShift,
  SkillShare,
  SkillSupply,
  SkillTrend,
} from '@repo/api';
import { isKnownSkill, skillName } from '@repo/jobs';

/**
 * The name to show for each skill key: the alias list's when it knows the
 * skill, else the spelling posts use most ("AI tools", not the key "ai
 * tools"). Counted once per load.
 */
export const spellingCounter = () => {
  const counts = new Map<string, Map<string, number>>();
  return {
    add(key: string, written: string) {
      const name = written.trim().replace(/\s+/g, ' ');
      if (!name) return;
      const byName = counts.get(key) ?? new Map<string, number>();
      byName.set(name, (byName.get(name) ?? 0) + 1);
      counts.set(key, byName);
    },
    names(): ReadonlyMap<string, string> {
      const names = new Map<string, string>();
      for (const [key, byName] of counts) {
        if (isKnownSkill(key)) continue;
        const [best] = [...byName].sort(
          (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en')
        );
        if (best) names.set(key, skillName(best[0]));
      }
      return names;
    },
  };
};

type Named = { key: string; name: string };
const rename =
  (names: ReadonlyMap<string, string>) =>
  <T extends Named>(item: T): T => ({
    ...item,
    name: names.get(item.key) ?? item.name,
  });

/** The overview with every skill shown by its usual spelling. */
export const namedTrends = (
  trends: HiringTrends,
  names: ReadonlyMap<string, string>
): HiringTrends => {
  const r = rename(names);
  return {
    ...trends,
    skills: trends.skills.map(r<SkillShare>),
    rising: trends.rising.map(r<SkillShare>),
    falling: trends.falling.map(r<SkillShare>),
    supply: trends.supply.map(r<SkillSupply>),
    seekersSince: trends.seekersSince && {
      ...trends.seekersSince,
      rising: trends.seekersSince.rising.map(r<SeekerShift>),
      falling: trends.seekersSince.falling.map(r<SeekerShift>),
    },
    industries: trends.industries && {
      ...trends.industries,
      industries: trends.industries.industries.map((industry) => ({
        ...industry,
        skills: industry.skills.map(r),
      })),
    },
  };
};

/** One skill's trend, named the same way. */
export const namedSkill = (
  trend: SkillTrend,
  names: ReadonlyMap<string, string>
): SkillTrend => {
  const r = rename(names);
  return {
    ...r(trend),
    current: r(trend.current),
    together: trend.together.map(r<SkillShare>),
    supply: trend.supply ? r(trend.supply) : null,
  };
};

/** One industry's trend, its skills named the same way. */
export const namedIndustry = (
  trend: IndustryTrend,
  names: ReadonlyMap<string, string>
): IndustryTrend => ({
  ...trend,
  skills: trend.skills.map(rename(names)),
});

/** One country's trend, its skills named the same way. */
export const namedCountry = (
  trend: CountryTrend,
  names: ReadonlyMap<string, string>
): CountryTrend => ({
  ...trend,
  asked: trend.asked.map(rename(names)),
  offered: trend.offered.map(rename(names)),
});
