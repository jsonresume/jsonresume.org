import { Predicate } from 'effect';
import { headers } from './outcome';

/**
 * The sections that make a resume more than a name, a headline and a
 * link: the same rule that keeps a resume out of Explore and the sitemap
 * (`toEntry` in @repo/explore's listing.ts).
 */
const SECTIONS = [
  'work',
  'volunteer',
  'education',
  'awards',
  'certificates',
  'publications',
  'skills',
  'languages',
  'projects',
];

const record = (value: unknown): Readonly<Record<string, unknown>> =>
  Predicate.isObject(value) && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

/** A page search engines may list: a name and at least one section. */
export const isIndexable = (resume: unknown): boolean => {
  const name = record(record(resume)['basics'])['name'];
  return (
    Predicate.isString(name) &&
    name.trim() !== '' &&
    SECTIONS.some((key) => {
      const list = record(resume)[key];
      return Array.isArray(list) && list.length > 0;
    })
  );
};

/**
 * A themed page's headers. One that is only a name, a headline and links
 * says noindex in a header (nothing on the page changes): from 2026-12-11
 * an account a quarter of an hour was made to host a business's link (20
 * of 37 sign-ups in a day), as on 2026-12-03 for adverts. The page is
 * indexed again once it has a section.
 */
export const pageHeaders = (resume: unknown): Record<string, string> => ({
  ...headers('text/html; charset=utf-8'),
  ...(isIndexable(resume) ? {} : { 'x-robots-tag': 'noindex' }),
});
