import type { SkillMarket, SkillsMarket } from '@repo/api';
import { skillKey, skillName } from '@repo/jobs';
import { monthTrends, recentMonths } from './months';
import { WINDOW_MONTHS } from './overview';
import { payOf, payStats, type TrendPost } from './post';
import { skillCounts, yearBefore } from './skills';
import { seekerSkillCounts, type SeekerPost } from './supply';

const PAY_MONTHS = 12;

/** A resume's skills: each skill's name and keywords ("React", "TypeScript"). */
export const resumeSkillNames = (resume: unknown): string[] => {
  if (typeof resume !== 'object' || resume === null) return [];
  const skills = (resume as { skills?: unknown }).skills;
  if (!Array.isArray(skills)) return [];
  return skills.flatMap((skill: unknown) => {
    if (typeof skill !== 'object' || skill === null) return [];
    const { name, keywords } = skill as { name?: unknown; keywords?: unknown };
    return [
      ...(typeof name === 'string' ? [name] : []),
      ...(Array.isArray(keywords)
        ? keywords.filter((k): k is string => typeof k === 'string')
        : []),
    ];
  });
};

/**
 * The resume's skills in the market: how often posts in the window ask for
 * each, against a year before, people seeking work per post, and stated
 * pay. Most asked for first.
 */
export function skillsMarket(
  posts: ReadonlyArray<TrendPost>,
  seekers: ReadonlyArray<SeekerPost>,
  asOfDay: number,
  names: ReadonlyArray<string>,
  tracked: ReadonlySet<string>,
  shown: ReadonlyMap<string, string> = new Map()
): SkillsMarket {
  const { months } = monthTrends(posts, asOfDay);
  const window = recentMonths(months, WINDOW_MONTHS);
  const inWindow = new Set(window);
  const now = posts.filter((p) => inWindow.has(p.month));
  const before = yearBefore(window, new Set(months.map((m) => m.month)));
  const then = before && posts.filter((p) => before.includes(p.month));
  const asked = skillCounts(now);
  const askedThen = then ? skillCounts(then) : undefined;
  const offered = seekerSkillCounts(
    seekers.filter((s) => inWindow.has(s.month))
  );
  const payWindow = new Set(recentMonths(months, PAY_MONTHS));
  const keys = [...new Set(names.map(skillKey))].filter(Boolean).slice(0, 60);
  const skills = keys.map((key): SkillMarket => {
    const n = asked.get(key) ?? 0;
    const pay = payStats(
      posts
        .filter((p) => payWindow.has(p.month) && p.skills.includes(key))
        .map(payOf)
        .filter((v): v is number => v !== null)
    );
    const seekersOf = offered.get(key) ?? 0;
    return {
      key,
      name:
        shown.get(key) ??
        skillName(names.find((x) => skillKey(x) === key) ?? key),
      posts: n,
      share: now.length > 0 ? n / now.length : 0,
      before:
        askedThen && then && then.length > 0
          ? (askedThen.get(key) ?? 0) / then.length
          : null,
      perJob: n >= 5 && seekersOf >= 5 ? seekersOf / n : null,
      payMedian: pay?.median ?? null,
      tracked: tracked.has(key),
    };
  });
  return {
    window: {
      from: window[0] ?? '',
      to: window[window.length - 1] ?? '',
      posts: now.length,
    },
    skills: skills.sort(
      (a, b) => b.posts - a.posts || a.name.localeCompare(b.name, 'en')
    ),
  };
}
