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

const names = new Intl.DisplayNames(['en'], { type: 'region' });
/** "IN" → "India". */
export const countryName = (code: string) => {
  try {
    return names.of(code) ?? code;
  } catch {
    return code;
  }
};

/** A country in a path: "United Kingdom" → "united-kingdom", "Türkiye" → "turkiye". */
export const countrySlug = (code: string) =>
  countryName(code)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/**
 * The first month read in full, so the first with a page at
 * /jobs/trends/months/:month (the overview's `firstMonth`). Older months
 * are only counted.
 */
export const FIRST_READ_MONTH = '2025-09';

/** Whether a month ("2026-12") has a page: read in full, not in the future. */
export const hasMonthPage = (month: string, now: Date = new Date()) =>
  month >= FIRST_READ_MONTH && month <= now.toISOString().slice(0, 7);
