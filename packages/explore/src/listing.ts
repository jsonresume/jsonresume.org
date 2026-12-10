import type { ResumeListing } from '@repo/api';
import { placeText } from '@repo/jobs/place';
import { skillKey } from '@repo/jobs/skills';
import { withCurrentNames } from '@repo/resume-formats/names';
import { asJsonResume } from '@repo/resume-formats/reactive';
import {
  employer,
  entries,
  isDeadPhoto,
  text,
  texts,
} from '@repo/resume-formats/read';

/** A resume ready to search: what Explore shows, and the words it matches. */
export interface Entry {
  listing: ResumeListing;
  /** Every word of what's searchable (name, headline, place, skills, jobs), lower-cased. */
  words: ReadonlySet<string>;
  /** Every skill, as written, for showing the ones a search matched. */
  skills: ReadonlyArray<string>;
  /** Skills and keywords as keys (`skillKey`), so "NodeJS" is "Node.js". */
  skillKeys: ReadonlySet<string>;
  /** How complete it looks (headline, skills, photo, jobs): fuller first. */
  fullness: number;
}

/** The raw row: a username, its resume (basics, skills, work, meta) and when it was saved here. */
export interface Row {
  username: string;
  resume: unknown;
  updatedAt: Date | null;
}

// The sample resume's own date, kept by everyone who started from it.
const SAMPLE_DATE = '2017-12-24';

/** meta.lastModified, when it is a real date: not the sample's, not in the future. */
export const lastModifiedOf = (value: unknown, now = Date.now()) => {
  const raw = text(value);
  if (!raw || raw.startsWith(SAMPLE_DATE)) return null;
  const at = new Date(raw);
  const time = at.getTime();
  return Number.isNaN(time) || time > now || at.getUTCFullYear() < 2000
    ? null
    : at;
};

const town = (location: unknown): string | null => {
  const l = entries([location])[0];
  return l
    ? placeText(text(l['city']), text(l['region']), text(l['countryCode']))
    : null;
};

const httpsImage = (basics: Readonly<Record<string, unknown>>) => {
  const url = text(basics['image']) ?? text(basics['picture']);
  return url && /^https:\/\/[^\s"'<>]+$/.test(url) && !isDeadPhoto(url)
    ? url
    : null;
};

/**
 * The skills a resume lists: each group's keywords (the specific ones), or
 * its name when it has none ("Frontend" says little next to "React").
 */
const skillsOf = (resume: Readonly<Record<string, unknown>>) => {
  const all = entries(resume['skills']).flatMap((g) => {
    const keywords = texts(g['keywords']);
    return keywords.length > 0 ? keywords : text(g['name']) ?? [];
  });
  const seen = new Set<string>();
  return all.filter((s) => {
    const key = s.toLowerCase();
    if (seen.has(key) || s.length > 40) return false;
    seen.add(key);
    return true;
  });
};

/** The sections that make a resume more than a name and a headline. */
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

/** A row as Explore lists it, or undefined when there is nothing to show. */
export const toEntry = (row: Row): Entry | undefined => {
  // Written in another shape (Reactive Resume, "experience", { data }): read
  // as the page shows it. 16 such resumes weren't listed (2026-12-10).
  const found = entries([asJsonResume(row.resume)])[0];
  if (!found) return undefined;
  // Older field names (basics.headline, work.company) read as today's.
  const resume = withCurrentNames(found);
  const basics = entries([resume['basics']])[0] ?? {};
  const name = text(basics['name']);
  const label = text(basics['label']) ?? null;
  const skills = skillsOf(resume);
  const work = entries(resume['work']);
  // A name and at least one section, or it is an empty template or an
  // advert: on 2026-12-03, 17 of the 22 accounts made in 30 days for a
  // product or site (a quiz, a directory, an SEO agency) were listed here
  // and in the sitemap with only a name, a tagline and a link.
  if (!name || !SECTIONS.some((key) => entries(resume[key]).length > 0))
    return undefined;
  const location = town(basics['location']);
  const image = httpsImage(basics);
  const listing: ResumeListing = {
    username: row.username,
    name,
    label,
    location,
    image,
    skills: skills.slice(0, 8),
    updatedAt:
      (
        row.updatedAt ??
        lastModifiedOf(entries([resume['meta']])[0]?.['lastModified'])
      )?.toISOString() ?? null,
  };
  const searchable = [
    row.username,
    name,
    label,
    location,
    text(basics['summary']),
    ...skills,
    ...work.flatMap((w) => [text(w['position']), employer(w)]),
  ]
    .filter(Boolean)
    .join(' \n ');
  return {
    listing,
    words: new Set(wordsOf(searchable)),
    skills,
    skillKeys: new Set(skills.map(skillKey)),
    fullness:
      (label ? 2 : 0) +
      Math.min(skills.length, 6) / 3 +
      (image ? 1 : 0) +
      (work.length > 0 ? 1 : 0) +
      (location ? 0.5 : 0),
  };
};

/**
 * The words of some text, lower-cased: split on spaces and punctuation, but
 * keeping what skills are spelled with ("c#", "c++", "node.js", "ci/cd" is
 * two words), without a sentence's closing full stop.
 */
export const wordsOf = (text: string) =>
  text
    .toLowerCase()
    .split(/[\s,;:/()|"'!?[\]{}<>]+/)
    .map((w) => w.replace(/\.+$/, ''))
    .filter((w) => w.length > 0);

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** The editor's "Start from an example" (`@jsonresume/sample-data`), saved as is. */
export const SAMPLE_KEYS = new Set([
  'jane developer|full stack software engineer',
]);

export const templateKey = (name: string, label: string | null | undefined) =>
  `${name.toLowerCase()}|${(label ?? '').toLowerCase()}`;

/**
 * Drops copies of a template: our own example always; otherwise, when three
 * or more resumes share a name and headline (the schema's sample, "John
 * Doe", someone's resume copied as a start), only one whose username is that
 * name stays.
 */
export const dropTemplates = (all: ReadonlyArray<Entry>): Entry[] => {
  const key = (e: Entry) => templateKey(e.listing.name, e.listing.label);
  const counts = new Map<string, number>();
  for (const e of all) counts.set(key(e), (counts.get(key(e)) ?? 0) + 1);
  return all.filter(
    (e) =>
      !SAMPLE_KEYS.has(key(e)) &&
      ((counts.get(key(e)) ?? 0) < 3 ||
        squash(e.listing.username) === squash(e.listing.name))
  );
};
