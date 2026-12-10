import { Predicate } from 'effect';
import { withDates } from './dates.ts';
import { withPhotoUrls } from './photos.ts';
import { withSchemes } from './links.ts';
import {
  asAward,
  asBasics,
  asEntry,
  asJob,
  RENAMED_SECTIONS,
} from './entryNames.ts';
import type { ResumeDocument } from './render.ts';

/* Shapes people write that themes crash on, or drop, read the way the
   schema means them. Found by rendering every hosted resume in its own
   theme (2026-11-18). */

type Entry = Record<string, unknown>;

const SECTIONS = [
  'work',
  'volunteer',
  'education',
  'awards',
  'certificates',
  'publications',
  'skills',
  'languages',
  'interests',
  'references',
  'projects',
];

/** The networks people link most, named as they name themselves. */
const NETWORKS: Record<string, string> = {
  github: 'GitHub',
  gitlab: 'GitLab',
  linkedin: 'LinkedIn',
  twitter: 'Twitter',
  x: 'X',
  stackoverflow: 'Stack Overflow',
  youtube: 'YouTube',
  soundcloud: 'SoundCloud',
};

/** A profile's network from its address: "https://github.com/ada" is GitHub. */
const networkOf = (url: unknown): string | undefined => {
  if (!Predicate.isString(url)) return undefined;
  try {
    const host = new URL(url).hostname.replace(/^www\./, '');
    const label = host.split('.').slice(-2, -1)[0] ?? host;
    if (!label) return undefined;
    return NETWORKS[label] ?? label.charAt(0).toUpperCase() + label.slice(1);
  } catch {
    return undefined;
  }
};

/** The name an address ends in: "https://github.com/ada/" is ada, a site its host. */
const usernameOf = (url: unknown): string | undefined => {
  if (!Predicate.isString(url)) return undefined;
  try {
    const { hostname, pathname } = new URL(url);
    const last = pathname.split('/').filter(Boolean).pop();
    return last ? decodeURIComponent(last) : hostname.replace(/^www\./, '');
  } catch {
    return undefined;
  }
};

/** A username from the address when it has none: themes print it and link it. */
const withUsername = (p: Entry): Entry => {
  const username = p['username'];
  if (Predicate.isString(username) && username.trim()) return p;
  const derived = usernameOf(p['url']);
  return derived ? { ...p, username: derived } : p;
};

/** Profiles with a network (themes read it as a string), from the address if missing; empty ones go. */
const profiles = (list: unknown): Entry[] =>
  (Array.isArray(list) ? list : []).flatMap((p: unknown) => {
    if (!Predicate.isObject(p)) return [];
    // A network alone (no address, no username) shows nothing, and
    // themes that shorten the address fail on it.
    const filled = (k: string) =>
      Predicate.isString(p[k]) && String(p[k]).trim() !== '';
    if (!filled('url') && !filled('username')) return [];
    const network = p['network'];
    if (Predicate.isString(network) && network.trim()) return [withUsername(p)];
    const named = networkOf(p['url']);
    return named ? [withUsername({ ...p, network: named })] : [];
  });

/** A list item as text: an object's text values joined ("Pump: built it"). */
const asText = (item: unknown): string[] => {
  if (Predicate.isString(item)) return [item];
  if (Predicate.isNumber(item)) return [String(item)];
  if (!Predicate.isObject(item)) return [];
  const parts = Object.values(item).filter(Predicate.isString);
  return parts.length > 0 ? [parts.join(': ')] : [];
};

const TEXT_LISTS = ['highlights', 'keywords', 'courses'];
/** Text written as a list of lines: themes run markdown on it (lucide stops). */
const TEXTS = ['summary', 'description'];
/** Ratings written as numbers (5 of 5): themes call string methods on them. */
const TEXT_RATINGS = ['level', 'fluency'];

const withTextLists = (entry: unknown): unknown => {
  if (!Predicate.isObject(entry)) return entry;
  const out: Entry = { ...entry };
  withDates(out);
  for (const key of TEXT_LISTS) {
    const list = out[key];
    if (Array.isArray(list)) out[key] = list.flatMap(asText);
  }
  for (const key of TEXTS)
    if (Array.isArray(out[key])) out[key] = out[key].flatMap(asText).join('\n');
  for (const key of TEXT_RATINGS) {
    const rating = out[key];
    if (rating === undefined || Predicate.isString(rating)) continue;
    if (Predicate.isNumber(rating)) out[key] = String(rating);
    else delete out[key];
  }
  return out;
};

/**
 * A section as the list themes iterate: skills written as a map of groups
 * ({ backend: [...] }) become groups, references written as one sentence
 * become one reference, a single entry (mostly text) becomes a list of one;
 * anything else that isn't a list renders as nothing.
 */
const asList = (section: string, value: unknown): unknown[] => {
  if (Array.isArray(value)) return value;
  if (section === 'skills' && Predicate.isObject(value))
    return Object.entries(value).map(([name, keywords]) => ({
      name,
      keywords: Array.isArray(keywords) ? keywords : [keywords],
    }));
  if (section === 'references' && Predicate.isString(value))
    return [{ name: '', reference: value }];
  // One entry written without its list: mostly text ("name", "summary").
  if (Predicate.isObject(value) && !Array.isArray(value)) {
    const values = Object.values(value);
    const text = values.filter(Predicate.isString).length;
    if (text > 0 && text * 2 >= values.length) return [value];
  }
  return [];
};

/**
 * Without nulls, which the schema never has: themes print them ("Published
 * on: null" in elegant) or read them as lists (even stops on `highlights:
 * null`). Missing is what every theme expects for "not given".
 */
const withoutNull = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.filter((item) => item !== null).map(withoutNull)
    : Predicate.isObject(value)
    ? withoutNulls(value)
    : value;
const withoutNulls = (entry: Entry): Entry =>
  Object.fromEntries(
    Object.entries(entry).flatMap(([key, value]) =>
      value === null ? [] : [[key, withoutNull(value)]]
    )
  );

/** Every section a list of entries, their text lists, ratings and dates as themes read them, profiles named, and a name. */
export const withSchemaShapes = (resume: ResumeDocument): ResumeDocument => {
  const out: Entry = withoutNulls(resume);
  for (const section of SECTIONS) {
    if (out[section] === undefined || out[section] === null) continue;
    out[section] = asList(section, out[section]).map(withTextLists);
  }
  const basics: Entry = Predicate.isObject(out['basics'])
    ? { ...out['basics'] }
    : {};
  // A list of languages inside basics belongs to the languages section.
  if (Array.isArray(basics['languages'])) {
    if (out['languages'] === undefined)
      out['languages'] = basics['languages'].map(withTextLists);
    delete basics['languages'];
  }
  if (Array.isArray(out['awards'])) out['awards'] = out['awards'].map(asAward);
  if (Array.isArray(out['work'])) out['work'] = out['work'].map(asJob);
  for (const section of RENAMED_SECTIONS) {
    const list = out[section];
    if (Array.isArray(list)) out[section] = list.map(asEntry(section));
  }
  out['basics'] = {
    ...withPhotoUrls(asBasics(basics)),
    name: Predicate.isString(basics['name']) ? basics['name'] : '',
    profiles: profiles(basics['profiles']),
  };
  return withSchemes(out);
};
