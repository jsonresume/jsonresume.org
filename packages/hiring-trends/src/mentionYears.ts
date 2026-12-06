import { KEYWORDS } from './keywords';

/** A year of "Who is hiring?" posts: how many, and how many name each skill. */
export interface MentionYear {
  year: string;
  posts: number;
  skills: ReadonlyMap<string, number>;
}

/** Years with fewer posts are left off the long view (every one has 2,000+). */
export const MIN_YEAR_POSTS = 300;

const covered = new Set(KEYWORDS.map((k) => k.key));

/**
 * The share of each year's posts naming `key`, oldest first; empty for a
 * skill the keywords don't cover, whose zeroes would mean nothing.
 */
export const skillMentionYears = (
  years: ReadonlyArray<MentionYear>,
  key: string
) =>
  covered.has(key)
    ? years
        .filter((y) => y.posts >= MIN_YEAR_POSTS)
        .map((y) => {
          const posts = y.skills.get(key) ?? 0;
          return { year: y.year, posts, share: posts / y.posts };
        })
    : [];
