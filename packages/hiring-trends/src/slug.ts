/**
 * A skill key in a path: spaces as hyphens ("machine learning" →
 * "machine-learning"), the rest escaped ("c++" → "c%2B%2B"). Keys never
 * hold a hyphen between words (foldSkill makes it a space), so it reads back.
 */
export const skillSlug = (key: string) =>
  encodeURIComponent(key.replace(/ /g, '-'));

/** The name a slug stands for, to fold with skillKey. */
export const slugName = (slug: string) => {
  try {
    return decodeURIComponent(slug).replace(/-/g, ' ');
  } catch {
    return slug.replace(/-/g, ' ');
  }
};

/** Industries with this many posts in the window get a page. */
export const MIN_INDUSTRY_PAGE = 15;

/** An industry (sector key) in a path: "developer_tools" → "developer-tools". */
export const industrySlug = (key: string) => key.replace(/_/g, '-');
