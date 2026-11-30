import { Predicate } from 'effect';

/** An award as the schema names it: name → title, issuer → awarder. */
export const asAward = (entry: unknown): unknown => {
  if (!Predicate.isObject(entry)) return entry;
  const title = entry['title'] ?? entry['name'] ?? entry['award'];
  const awarder = entry['awarder'] ?? entry['issuer'];
  return {
    ...entry,
    title: Predicate.isString(title) ? title : '',
    ...(awarder === undefined ? {} : { awarder }),
  };
};

const filled = (entry: Record<string, unknown>, key: string) =>
  Predicate.isString(entry[key]) && String(entry[key]).trim() !== '';

/** The value of `before` as `now`, when only the pre-1.0 name has one. */
const renamed = (
  entry: Record<string, unknown>,
  pairs: ReadonlyArray<readonly [now: string, before: string]>
) => {
  const out = { ...entry };
  for (const [now, before] of pairs)
    if (!filled(out, now) && filled(out, before)) out[now] = out[before];
  return out;
};

/**
 * A job as the schema names it since 1.0: company → name (24% of jobs in
 * public resumes), website → url. Themes read only the new names.
 */
export const asJob = (entry: unknown): unknown =>
  Predicate.isObject(entry)
    ? renamed(entry, [
        ['name', 'company'],
        ['url', 'website'],
      ])
    : entry;

/** basics before 1.0: picture (822 public resumes) and website (929). */
export const asBasics = (basics: Record<string, unknown>) =>
  renamed(basics, [
    ['image', 'picture'],
    ['url', 'website'],
  ]);

/** Entries' pre-1.0 names: website → url (1,119 entries), gpa → score (448). */
export const asEntry = (entry: unknown): unknown =>
  Predicate.isObject(entry)
    ? renamed(entry, [
        ['url', 'website'],
        ['score', 'gpa'],
      ])
    : entry;
