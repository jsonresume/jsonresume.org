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

type Pairs = ReadonlyArray<readonly [now: string, before: string]>;

const DATES: Pairs = [
  ['startDate', 'start'],
  ['endDate', 'end'],
];

/** The value of `before` as `now`, when only the pre-1.0 name has one. */
const renamed = (entry: Record<string, unknown>, pairs: Pairs) => {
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
    ? renamed(entry, [['name', 'company'], ['url', 'website'], ...DATES])
    : entry;

/** basics before 1.0: picture (822 public resumes), website (929); headline (LinkedIn's label). */
export const asBasics = (basics: Record<string, unknown>) =>
  renamed(basics, [
    ['image', 'picture'],
    ['url', 'website'],
    ['label', 'headline'],
  ]);

/**
 * Other sections' earlier names: website → url (1,119 volunteer and
 * publication entries; projects and schools too), gpa → score (448
 * entries), start/end, and a certificate's startDate as its date (197
 * people).
 */
const SECTIONS: Record<string, Pairs> = {
  volunteer: [['url', 'website'], ...DATES],
  publications: [['url', 'website']],
  projects: [['url', 'website'], ...DATES],
  education: [['url', 'website'], ['score', 'gpa'], ...DATES],
  certificates: [['date', 'startDate']],
};

export const RENAMED_SECTIONS = Object.keys(SECTIONS);

export const asEntry =
  (section: string) =>
  (entry: unknown): unknown =>
    Predicate.isObject(entry) ? renamed(entry, SECTIONS[section] ?? []) : entry;
