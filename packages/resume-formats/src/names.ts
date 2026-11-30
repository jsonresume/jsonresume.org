import { Predicate } from 'effect';
import type { Entry } from './read';

type Pairs = ReadonlyArray<readonly [now: string, before: string]>;

const filled = (entry: Entry, key: string) =>
  Predicate.isString(entry[key]) && String(entry[key]).trim() !== '';

const DATES: Pairs = [
  ['startDate', 'start'],
  ['endDate', 'end'],
];

const BASICS: Pairs = [
  ['image', 'picture'],
  ['url', 'website'],
  ['label', 'headline'],
];

const SECTIONS: Record<string, Pairs> = {
  work: [['name', 'company'], ['url', 'website'], ...DATES],
  volunteer: [['url', 'website'], ...DATES],
  publications: [['url', 'website']],
  projects: [['url', 'website'], ...DATES],
  education: [['url', 'website'], ['score', 'gpa'], ...DATES],
  certificates: [['date', 'startDate']],
};

/** Each older name with a value where the current one has none, as a path. */
const each = (
  resume: Entry,
  visit: (
    path: string,
    entry: Record<string, unknown>,
    pair: Pairs[number]
  ) => void
) => {
  const walk = (value: unknown, pairs: Pairs, path: string) => {
    if (!Predicate.isObject(value)) return;
    for (const pair of pairs)
      if (!filled(value, pair[0]) && filled(value, pair[1]))
        visit(`${path}.${pair[1]}`, value, pair);
  };
  walk(resume['basics'], BASICS, 'basics');
  for (const [section, pairs] of Object.entries(SECTIONS)) {
    const list = resume[section];
    if (Array.isArray(list))
      list.forEach((entry, i) => walk(entry, pairs, `${section}[${i}]`));
  }
};

/**
 * A resume with the names fields had before schema 1.0 read as today's:
 * company (4,678 jobs in public resumes), website, picture, gpa, headline,
 * start and end, and a certificate's startDate as its date. The current
 * name wins when both are there. `move` takes the older key out too, for
 * the editor's rename; reading for a page or a download keeps it.
 */
export const withCurrentNames = (
  resume: Entry,
  { move = false }: { move?: boolean } = {}
): Entry => {
  const out: Record<string, unknown> = structuredClone({ ...resume });
  each(out, (_path, entry, [now, before]) => {
    entry[now] = entry[before];
    if (move) delete entry[before];
  });
  return out;
};

/** Where the resume uses an older name: "work[0].company". */
export const olderNames = (resume: Entry): ReadonlyArray<string> => {
  const paths: string[] = [];
  each(resume, (path) => paths.push(path));
  return paths;
};
