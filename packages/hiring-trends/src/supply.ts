import type { SkillSupply } from '@repo/api';
import { skillName } from '@repo/jobs';
import type { TrendPost } from './post';
import { skillCounts } from './skills';

/** A "Who wants to be hired?" post as the trends read it: facts only. */
export interface SeekerPost {
  /** The thread's month, "2026-11". */
  month: string;
  /** Whole days after its thread opened that it was posted. */
  day: number;
  skills: ReadonlyArray<string>;
  remote: string;
  relocate: string;
  country: string | null;
}

/** Seekers per month. */
export const seekerMonths = (seekers: ReadonlyArray<SeekerPost>) => {
  const counts = new Map<string, number>();
  for (const s of seekers) counts.set(s.month, (counts.get(s.month) ?? 0) + 1);
  return counts;
};

/** Skills listed per seeker post, like skillCounts for jobs. */
export const seekerSkillCounts = (seekers: ReadonlyArray<SeekerPost>) => {
  const counts = new Map<string, number>();
  for (const s of seekers)
    for (const key of s.skills) counts.set(key, (counts.get(key) ?? 0) + 1);
  return counts;
};

/** One skill's supply in the same months as `jobs`. */
export const supplyOf = (
  key: string,
  jobs: number,
  seekers: ReadonlyMap<string, number>
): SkillSupply => {
  const offered = seekers.get(key) ?? 0;
  return {
    key,
    name: skillName(key),
    jobs,
    seekers: offered,
    perJob: jobs > 0 ? offered / jobs : 0,
  };
};

/**
 * Kinds of work rather than skills. Job posts name them ("AI", "APIs",
 * "Backend") where seekers list the tools ("PyTorch", "FastAPI"), so they
 * showed as scarce (0.3 seekers per "AI" post) when the words just
 * differ. Left out of supply; rising and falling still show them.
 */
export const CATEGORIES: ReadonlySet<string> = new Set([
  'ai',
  'ai tools',
  'api',
  'apis',
  'backend',
  'frontend',
  'full stack',
  'cloud',
  'devops',
  'distributed systems',
  'infrastructure',
  'mobile',
  'networking',
  'security',
  'web',
]);

/**
 * Skills both sides name often enough to compare (ten posts each), by
 * seekers per job post, most contested first. Over the same months, so a
 * month imported on one side only doesn't tilt it.
 */
export function skillSupply(
  posts: ReadonlyArray<TrendPost>,
  seekers: ReadonlyArray<SeekerPost>,
  min = 10
): SkillSupply[] {
  const months = new Set(seekers.map((s) => s.month));
  const jobs = skillCounts(posts.filter((p) => months.has(p.month)));
  const offered = seekerSkillCounts(seekers);
  return [...jobs]
    .filter(
      ([key, n]) =>
        n >= min && (offered.get(key) ?? 0) >= min && !CATEGORIES.has(key)
    )
    .map(([key, n]) => supplyOf(key, n, offered))
    .sort((a, b) => b.perJob - a.perJob || a.key.localeCompare(b.key, 'en'));
}
