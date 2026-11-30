import { Predicate } from 'effect';

/** A web address written without its scheme: github.com/ada, www.ada.dev. */
const BARE = /^(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?:[/?#]\S*)?$/i;

/** "github.com/ada" as "https://github.com/ada"; anything else as it is. */
const withScheme = (value: unknown) =>
  Predicate.isString(value) && BARE.test(value.trim())
    ? `https://${value.trim()}`
    : value;

const linked = (entry: unknown): unknown =>
  Predicate.isObject(entry) && Predicate.isString(entry['url'])
    ? { ...entry, url: withScheme(entry['url']) }
    : entry;

/**
 * Links written without https:// (about 70 public resumes): a theme puts
 * them in href as they are, so a reader's click went to
 * jsonresume.org/github.com/ada, a 404. Every url in basics, its profiles
 * and each section's entries gets the scheme.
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
