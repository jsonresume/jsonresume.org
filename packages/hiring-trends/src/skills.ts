import type { SkillShare } from '@repo/api';
import { skillName } from '@repo/jobs';
import { addMonths, type TrendPost } from './post';

/** Posts per skill key. */
/** Fewer posts than this in every thread together: no page for the skill. */
export const MIN_POSTS = 15;

export const skillCounts = (posts: ReadonlyArray<TrendPost>) => {
  const counts = new Map<string, number>();
  for (const post of posts)
    for (const key of post.skills) counts.set(key, (counts.get(key) ?? 0) + 1);
  return counts;
};

/** The same months a year earlier, when every one of them has posts. */
export const yearBefore = (
  window: ReadonlyArray<string>,
  present: ReadonlySet<string>
) => {
  const before = window.map((m) => addMonths(m, -12));
  return before.every((m) => present.has(m)) ? before : undefined;
};

/**
 * Each skill's share of the window's posts, against its share in the same
 * months a year before. Skills under `min` posts in both are left out:
 * a share of three posts says little.
 */
export function skillShares(
  now: ReadonlyArray<TrendPost>,
  then: ReadonlyArray<TrendPost> | undefined,
  min = 5
): SkillShare[] {
  const current = skillCounts(now);
  const earlier = then ? skillCounts(then) : undefined;
  const keys = new Set([...current.keys(), ...(earlier?.keys() ?? [])]);
  const shares: SkillShare[] = [];
  for (const key of keys) {
    const posts = current.get(key) ?? 0;
    const was = earlier?.get(key) ?? 0;
    if (posts < min && was < min) continue;
    shares.push({
      key,
      name: skillName(key),
      posts,
      share: now.length > 0 ? posts / now.length : 0,
      before: then && then.length > 0 ? was / then.length : null,
    });
  }
  return shares.sort(
    (a, b) => b.posts - a.posts || a.key.localeCompare(b.key, 'en')
  );
}

/** Skills whose share grew (or shrank) most, by percentage points. */
export const movers = (
  shares: ReadonlyArray<SkillShare>,
  direction: 1 | -1,
  count = 10
) =>
  shares
    .filter((s) => s.before !== null)
    .map((s) => ({ s, delta: (s.share - (s.before ?? 0)) * direction }))
    .filter(({ delta }) => delta > 0)
    .sort((a, b) => b.delta - a.delta)
    .slice(0, count)
    .map(({ s }) => s);
