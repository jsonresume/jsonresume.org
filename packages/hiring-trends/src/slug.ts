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
