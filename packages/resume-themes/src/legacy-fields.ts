import { Predicate } from 'effect';
import type { ResumeDocument } from './render.ts';

const legacyWebsite = (value: unknown) =>
  Predicate.isString(value) && /^https?:\/\//i.test(value) ? value : undefined;

/** This template reads `photo` and `website`, not the current schema fields. */
export function withLegacyBasics(
  theme: string,
  resume: ResumeDocument
): ResumeDocument {
  const basics = resume['basics'];
  if (theme !== 'tan-responsive' || !Predicate.isObject(basics)) return resume;
  return {
    ...resume,
    basics: {
      ...basics,
      picture: basics['picture'] ?? basics['image'],
      photo: basics['photo'] ?? basics['picture'] ?? basics['image'],
      website: basics['website'] ?? legacyWebsite(basics['url']),
    },
  };
}

/**
 * These older templates read `company` (and `website`), the schema's
 * names before 1.0: without them a job shows no employer, or no heading.
 * macchiato, flat and pumpkin found by rendering every theme (2026-11-30).
 */
const LEGACY_WORK = [
  'paper-plus-plus',
  'tan-responsive',
  'macchiato',
  'flat',
  'pumpkin',
];

export function withLegacyWorkNames(
  theme: string,
  resume: ResumeDocument
): ResumeDocument {
  if (!LEGACY_WORK.includes(theme) || !Array.isArray(resume['work']))
    return resume;
  return {
    ...resume,
    work: resume['work'].map((job: unknown) =>
      Predicate.isObject(job)
        ? {
            ...job,
            company: job['company'] ?? job['name'],
            website: job['website'] ?? legacyWebsite(job['url']),
            // This template has no summary slot, but does render bullets.
            ...(theme === 'tan-responsive' &&
            Predicate.isString(job['summary']) &&
            job['summary'].trim()
              ? {
                  highlights: [
                    job['summary']
                      .replace(
                        /[&<>"']/g,
                        (char) =>
                          ({
                            '&': '&amp;',
                            '<': '&lt;',
                            '>': '&gt;',
                            '"': '&quot;',
                            "'": '&#39;',
                          }[char] ?? char)
                      )
                      .replace(/\n/g, '<br>'),
                    ...(Array.isArray(job['highlights'])
                      ? job['highlights']
                      : []),
                  ],
                }
              : {}),
          }
        : job
    ),
  };
}

/**
 * kendall and its fork jacrys show Languages only when the first one has a
 * `name`, then print `language` and `fluency`: the section never showed
 * (231 of 317 kendall resumes list languages; found 2026-11-30).
 */
const NAMED_LANGUAGES = ['kendall', 'jacrys'];

export function withLegacyLanguageNames(
  theme: string,
  resume: ResumeDocument
): ResumeDocument {
  const languages = resume['languages'];
  if (!NAMED_LANGUAGES.includes(theme) || !Array.isArray(languages))
    return resume;
  return {
    ...resume,
    languages: languages.map((entry: unknown) =>
      Predicate.isObject(entry)
        ? { ...entry, name: entry['name'] ?? entry['language'] }
        : entry
    ),
  };
}

/** Each older template's field names, for the theme being rendered. */
export const withLegacyFields = (
  theme: string,
  resume: ResumeDocument
): ResumeDocument =>
  withLegacyLanguageNames(
    theme,
    withLegacyWorkNames(theme, withLegacyBasics(theme, resume))
  );
