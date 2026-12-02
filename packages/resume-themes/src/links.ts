import { Predicate } from 'effect';

/** A web address written without its scheme: github.com/ada, www.ada.dev. */
const BARE = /^(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?:[/?#]\S*)?$/i;

/** "github.com/ada" as "https://github.com/ada"; anything else as it is. */
const withScheme = (value: unknown) =>
  Predicate.isString(value) && BARE.test(value.trim())
    ? `https://${value.trim()}`
    : value;

/** The address fields: `url`, and `website` as older resumes call it. */
const LINK_FIELDS = ['url', 'website'] as const;

const linked = (entry: unknown): unknown => {
  if (!Predicate.isObject(entry)) return entry;
  const out: Record<string, unknown> = { ...entry };
  for (const field of LINK_FIELDS)
    if (Predicate.isString(entry[field])) out[field] = withScheme(entry[field]);
  return out;
};

/**
 * Links written without https:// (about 70 public resumes, and 94 more in
 * the older `website` field): a theme puts them in href as they are, so a
 * reader's click went to jsonresume.org/github.com/ada, a 404. Every url
 * and website in basics, its profiles and each section's entries gets the
 * scheme.
 */
export const withSchemes = (
  resume: Record<string, unknown>
): Record<string, unknown> => {
  const out: Record<string, unknown> = { ...resume };
  for (const [key, value] of Object.entries(resume))
    if (Array.isArray(value)) out[key] = value.map(linked);
  const basics = linked(resume['basics']);
  if (Predicate.isObject(basics)) {
    const profiles = basics['profiles'];
    out['basics'] = Array.isArray(profiles)
      ? { ...basics, profiles: profiles.map(linked) }
      : basics;
  }
  return out;
};
