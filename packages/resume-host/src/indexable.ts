import { hasSubstance } from '@repo/resume-formats/substance';
import { Predicate } from 'effect';
import { headers } from './outcome';

/**
 * A page search engines may list: a name and more than links (the rule
 * that also keeps a resume out of Explore and the sitemap).
 */
export const isIndexable = (resume: unknown): boolean => {
  const basics = Predicate.isObject(resume)
    ? (resume as Record<string, unknown>)['basics']
    : undefined;
  const name = Predicate.isObject(basics)
    ? (basics as Record<string, unknown>)['name']
    : undefined;
  return Predicate.isString(name) && name.trim() !== '' && hasSubstance(resume);
};

/**
 * A themed page's headers. One that is only a name, a headline and links
 * says noindex in a header (nothing on the page changes): from 2026-12-11
 * an account a quarter of an hour was made to host a business's link (20
 * of 37 sign-ups in a day), as on 2026-12-03 for adverts; then pages of
 * linked projects (`hasSubstance`). The page is indexed again once it holds
 * more.
 */
export const pageHeaders = (resume: unknown): Record<string, string> => ({
  ...headers('text/html; charset=utf-8'),
  ...(isIndexable(resume) ? {} : { 'x-robots-tag': 'noindex' }),
});
