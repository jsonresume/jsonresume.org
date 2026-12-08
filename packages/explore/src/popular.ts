import { skillKey, skillName } from '@repo/jobs/skills';
import type { Entry } from './listing';

/**
 * The skills most people list, each counted once per person and by its
 * skill key, so "Node", "NodeJS" and "Node.js" are one skill (as search
 * already matches them), shown by its known name or else as most people
 * write it ("Python", not "python"). Compounds such as "JavaScript /
 * TypeScript" are left out: as a search they'd only find that pairing.
 */
export const popularSkills = (all: ReadonlyArray<Entry>, count = 16) => {
  const tally = new Map<
    string,
    { n: number; spellings: Map<string, number> }
  >();
  for (const entry of all) {
    const counted = new Set<string>();
    for (const skill of entry.listing.skills) {
      if (/[/,&|]/.test(skill)) continue;
      const key = skillKey(skill);
      const seen = tally.get(key) ?? { n: 0, spellings: new Map() };
      seen.spellings.set(skill, (seen.spellings.get(skill) ?? 0) + 1);
      if (!counted.has(key)) seen.n += 1;
      counted.add(key);
      tally.set(key, seen);
    }
  }
  const commonest = (spellings: Map<string, number>) =>
    [...spellings].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
  return [...tally.values()]
    .sort((a, b) => b.n - a.n)
    .slice(0, count)
    .map((s) => skillName(commonest(s.spellings)));
};
