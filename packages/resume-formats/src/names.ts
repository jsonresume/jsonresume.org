import { Predicate } from 'effect';
import type { Entry } from './read';

type Pairs = ReadonlyArray<readonly [now: string, before: string]>;

const filled = (entry: Entry, key: string) =>
  Predicate.isString(entry[key]) && String(entry[key]).trim() !== '';

const renamed = (value: unknown, pairs: Pairs): unknown => {
  if (!Predicate.isObject(value)) return value;
  const out: Record<string, unknown> = { ...value };
  for (const [now, before] of pairs)
    if (!filled(out, now) && filled(out, before)) out[now] = out[before];
  return out;
};

const DATES: Pairs = [
  ['startDate', 'start'],
  ['endDate', 'end'],
];

const SECTIONS: Record<string, Pairs> = {
  work: [['name', 'company'], ['url', 'website'], ...DATES],
  volunteer: [['url', 'website'], ...DATES],
  publications: [['url', 'website']],
  projects: [['url', 'website'], ...DATES],
  education: [['url', 'website'], ['score', 'gpa'], ...DATES],
  certificates: [['date', 'startDate']],
};

/**
 * A resume with the names fields had before schema 1.0 read as today's:
 * company (4,678 jobs in public resumes), website, picture, gpa, headline,
 * start and end, and a certificate's startDate as its date. The
 * current name wins when both are there.
 */
export const withCurrentNames = (resume: Entry): Entry => {
  const out: Record<string, unknown> = { ...resume };
  out['basics'] = renamed(resume['basics'], [
    ['image', 'picture'],
    ['url', 'website'],
    ['label', 'headline'],
  ]);
  for (const [section, pairs] of Object.entries(SECTIONS)) {
    const list = resume[section];
    if (Array.isArray(list))
      out[section] = list.map((entry) => renamed(entry, pairs));
  }
  return out;
};
