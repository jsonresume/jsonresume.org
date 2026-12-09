import { Predicate } from 'effect';
import { withSchemaNames } from './loose';
import { fromHtml } from './reactiveText';
import {
  compact,
  type Entry,
  items,
  link,
  record,
  SECTIONS,
  shown,
  text,
} from './reactiveSections';

/* Reactive Resume's export (rxresu.me), read as a JSON Resume. People put
   it in resume.json or upload it as one; themes found almost nothing in it
   but a name and "[object Object]" for the website (11 hosted resumes on
   2026-12-09, versions 4 and 5 of its format). */

/** Its sections and summary, as v4 (`sections`) and v5 both carry them. */
export const isReactiveResume = (doc: unknown): doc is Entry => {
  const d = record(doc);
  return Predicate.isObject(d['sections']) && Predicate.isObject(d['metadata']);
};

/** Basics already written as JSON Resume (a mixed file): they stay as written. */
const KEPT = ['label', 'image', 'email', 'phone', 'url', 'summary'];
const kept = (b: Entry): Entry =>
  Object.fromEntries(
    Object.entries(b).filter(
      ([k, v]) =>
        (KEPT.includes(k) && text(v) !== undefined) ||
        (k === 'location' && Predicate.isObject(v) && !Array.isArray(v)) ||
        (k === 'profiles' && Array.isArray(v))
    )
  );

const basicsOf = (doc: Entry): Entry => {
  const b = record(doc['basics']);
  const picture = [b['picture'], doc['picture'], b['photo']]
    .map(record)
    .find((p) => link(p['url']));
  const summary = fromHtml(
    record(record(doc['sections'])['summary'])['content'] ??
      record(doc['summary'])['content'] ??
      b['summary']
  );
  const profiles = items(doc, 'profiles').map((p) =>
    compact({
      network: text(p['network']),
      username: text(p['username']),
      url: link(p['url']),
    })
  );
  const location = text(b['location']);
  // What is already JSON Resume wins: it is what the page showed.
  return {
    ...compact({
      name: text(b['name']) ?? '',
      label: text(b['headline'], b['label']),
      email: text(b['email']),
      phone: text(b['phone']),
      url: link(b['url']) ?? link(b['website']),
      image: picture && shown(picture) ? link(picture['url']) : undefined,
      summary:
        [summary.text, ...summary.items.map((i) => `- ${i}`)].join('\n') ||
        undefined,
      // Themes show a location's city; the whole place reads right there.
      location: location ? { city: location } : undefined,
      profiles: profiles.length > 0 ? profiles : undefined,
    }),
    ...kept(b),
  };
};

/** A JSON Resume from Reactive Resume's export; sections it already has as JSON Resume stay. */
export const fromReactiveResume = (doc: Entry): Entry => {
  const out: Entry = { basics: basicsOf(doc) };
  for (const [key, names, read] of SECTIONS) {
    const existing = doc[key];
    const list =
      Array.isArray(existing) && existing.length > 0
        ? existing
        : items(doc, ...names).map((i) => compact(read(i)));
    if (list.length > 0) out[key] = list;
  }
  const theme = record(doc['meta'])['theme'];
  if (Predicate.isString(theme)) out['meta'] = { theme };
  return out;
};

/** Top-level names a resume has, in the schema or as people write it. */
const RESUME_KEYS = [
  'basics',
  'work',
  'education',
  'skills',
  'experience',
  'summary',
  'projects',
  'personal_information',
  'contact',
];

/**
 * A resume an export wraps ({ data: { … }, export_type, warnings }), as
 * the resume inside: 3,036 words showed as 6 on one page (2026-12-09).
 */
const unwrapped = (doc: unknown): unknown => {
  if (!Predicate.isObject(doc) || Array.isArray(doc)) return doc;
  const outer = doc as Entry;
  if (RESUME_KEYS.some((k) => k in outer)) return doc;
  const inner = ['data', 'resume']
    .map((k) => outer[k])
    .find(
      (v): v is Entry =>
        Predicate.isObject(v) &&
        !Array.isArray(v) &&
        RESUME_KEYS.some((k) => k in v)
    );
  return inner ?? doc;
};

/** The resume as JSON Resume, whatever it was written as. */
export const asJsonResume = (written: unknown): unknown => {
  const doc = unwrapped(written);
  return isReactiveResume(doc)
    ? fromReactiveResume(doc)
    : Predicate.isObject(doc) && !Array.isArray(doc)
    ? withSchemaNames(doc as Entry)
    : doc;
};
