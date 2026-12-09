import { countryCodeOf } from '@repo/jobs/regions';
import type { TrendPost } from './post';
import { countrySlug } from './slug';
import type { SeekerPost } from './supply';

export { countryName, countrySlug } from './slug';

/** A country gets a page with this many people seeking work there… */
export const MIN_COUNTRY_SEEKERS = 20;
/** …or this many job posts based there, in the window. */
export const MIN_COUNTRY_POSTS = 15;

/**
 * Countries with a page, most people seeking work first, then most posts
 * based there: those with enough of either in the window's posts and seekers.
 */
export function countryPages(
  posts: ReadonlyArray<TrendPost>,
  seekers: ReadonlyArray<SeekerPost>
): ReadonlyArray<string> {
  const people = new Map<string, number>();
  const local = new Map<string, number>();
  for (const s of seekers)
    if (s.country) people.set(s.country, (people.get(s.country) ?? 0) + 1);
  for (const p of posts)
    if (p.countryCode)
      local.set(p.countryCode, (local.get(p.countryCode) ?? 0) + 1);
  const codes = new Set([...people.keys(), ...local.keys()]);
  return [...codes]
    .filter(
      (c) =>
        (people.get(c) ?? 0) >= MIN_COUNTRY_SEEKERS ||
        (local.get(c) ?? 0) >= MIN_COUNTRY_POSTS
    )
    .sort(
      (a, b) =>
        (people.get(b) ?? 0) - (people.get(a) ?? 0) ||
        (local.get(b) ?? 0) - (local.get(a) ?? 0) ||
        a.localeCompare(b, 'en')
    );
}

/**
 * The country a path or a person means, among those with a page: its
 * slug ("united-kingdom"), code ("GB", "gb"), name or alias ("UK", "USA").
 */
export const countryCodeFor = (
  input: string,
  pages: ReadonlyArray<string>
): string | undefined => {
  const text = input.trim();
  const bySlug = pages.find((c) => countrySlug(c) === text.toLowerCase());
  if (bySlug) return bySlug;
  const upper = text.toUpperCase();
  if (pages.includes(upper)) return upper;
  const code = countryCodeOf(text);
  return code && pages.includes(code) ? code : undefined;
};
