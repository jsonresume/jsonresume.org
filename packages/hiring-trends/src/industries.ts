import { type Industries, type Sector, sectorLabels } from '@repo/api';
import { skillName } from '@repo/jobs';
import { payOf, payStats, remoteMix, type TrendPost } from './post';

/** A month counts once this share of its posts have had their company read. */
const READ_SHARE = 0.7;
/** Industries named by fewer posts are left out. */
export const MIN_INDUSTRY_POSTS = 5;
const TOP_SKILLS = 5;

/** The window's months whose posts have (nearly) all been read for sectors. */
export const readMonths = (
  posts: ReadonlyArray<TrendPost>,
  window: ReadonlyArray<string>
) =>
  window.filter((month) => {
    const all = posts.filter((p) => p.month === month);
    const read = all.filter((p) => p.sectors !== undefined).length;
    return all.length > 0 && read / all.length >= READ_SHARE;
  });

/** Of posts that say where the work is, the share that are remote. */
export const remoteShare = (posts: ReadonlyArray<TrendPost>) => {
  const mix = remoteMix(posts);
  const stated = mix.onsite + mix.hybrid + mix.region + mix.anywhere;
  return stated > 0 ? (mix.region + mix.anywhere) / stated : 0;
};

const topSkills = (
  posts: ReadonlyArray<TrendPost>,
  tracked: (key: string) => boolean
) => {
  const counts = new Map<string, number>();
  for (const post of posts)
    for (const key of post.skills) counts.set(key, (counts.get(key) ?? 0) + 1);
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en'))
    .slice(0, TOP_SKILLS)
    .map(([key]) => ({ key, name: skillName(key), tracked: tracked(key) }));
};

/**
 * What the hiring companies work on, over the window's months whose posts
 * have been read for it: each industry's share of posts, how remote it is,
 * its pay and the skills it asks for. Null before any month is read.
 */
export function industries(
  posts: ReadonlyArray<TrendPost>,
  window: ReadonlyArray<string>,
  tracked: (key: string) => boolean
): Industries | null {
  const months = readMonths(posts, window);
  const set = new Set(months);
  const said = posts.filter(
    (p) => set.has(p.month) && p.sectors && p.sectors.length > 0
  );
  const from = months[0];
  const to = months[months.length - 1];
  if (!from || !to || said.length === 0) return null;
  const by = new Map<Sector, TrendPost[]>();
  for (const post of said)
    for (const sector of post.sectors ?? [])
      by.set(sector, [...(by.get(sector) ?? []), post]);
  return {
    from,
    to,
    posts: said.length,
    industries: [...by]
      .filter(([, list]) => list.length >= MIN_INDUSTRY_POSTS)
      .sort(
        (a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'en')
      )
      .map(([key, list]) => ({
        key,
        name: sectorLabels[key],
        posts: list.length,
        share: list.length / said.length,
        remote: remoteShare(list),
        payMedian:
          payStats(list.flatMap((p) => payOf(p) ?? []))?.median ?? null,
        skills: topSkills(list, tracked),
      })),
  };
}
