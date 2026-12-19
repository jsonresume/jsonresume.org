import { Predicate } from 'effect';

/** The sections that make a resume more than a name, a headline and a link. */
export const RESUME_SECTIONS = [
  'work',
  'volunteer',
  'education',
  'awards',
  'certificates',
  'publications',
  'skills',
  'languages',
  'projects',
] as const;

const field = (value: unknown, key: string): unknown =>
  Predicate.isObject(value) && !Array.isArray(value)
    ? (value as Record<string, unknown>)[key]
    : undefined;

/** A section's entries: the objects in it (as `entries` in read.ts). */
const list = (value: unknown): ReadonlyArray<unknown> =>
  Array.isArray(value) ? value.filter(Predicate.isObject) : [];

const rawList = (value: unknown): ReadonlyArray<unknown> =>
  Array.isArray(value) ? value : [];

const linked = (project: unknown): boolean => {
  const url = field(project, 'url');
  return Predicate.isString(url) && /^https?:\/\//i.test(url.trim());
};

/**
 * Whether a resume holds more than a name, a headline and links: at least
 * one section with an entry, and not only projects that each carry a link.
 * Explore, the sitemap and a page's indexing all read it.
 *
 * Adverts with no section came first (2026-12-03, 2026-12-11). Once those
 * pages stopped being indexed (#1128), the next wave (9 accounts from
 * 2026-11-30 to 2026-12-17, one browser setup) added one to three
 * projects, each a link to the business. No resume made before then had
 * only linked projects.
 */
export const hasSubstance = (resume: unknown): boolean => {
  const shown = RESUME_SECTIONS.filter(
    (key) => list(field(resume, key)).length > 0
  );
  if (shown.length === 0) return false;
  return !(
    shown.length === 1 &&
    shown[0] === 'projects' &&
    // Every entry as written: a stray string or null is not a link.
    rawList(field(resume, 'projects')).every(linked)
  );
};
