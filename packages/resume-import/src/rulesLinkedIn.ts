import { basicsOf, looksLikeName } from './rulesBasics';
import { tidy } from './rulesDates';
import { educationOf, PLACE, roleDates, workOf } from './rulesLinkedInEntries';

/**
 * LinkedIn's "Save to PDF" profile. Its text comes sidebar first (Contact,
 * Top Skills, Languages, Certifications, …), then the main column: name,
 * headline, location, Summary, Experience, Education. Every role has its
 * title above "January 2021 - Present (4 years)"; a company with several
 * roles heads them with its total time ("Acme" over "5 years 2 months").
 */

const SIDEBAR =
  /^(Contact|Top Skills|Languages|Certifications|Honors-Awards|Publications|Patents)$/;
const MAIN = /^(Summary|Experience|Education)$/;
const PAGE = /^Page \d+ of \d+$/;
/** A contact's kind after it: "jane.dev (Personal)", "(LinkedIn)" wrapped. */
const LABEL =
  /\s*\((LinkedIn|Personal|Company|Portfolio|Blog|Other|Mobile|Home|Work|RSS Feed)\)$/;

export const isLinkedInPdf = (lines: ReadonlyArray<string>) =>
  lines[0] === 'Contact' &&
  lines.some((l) => /linkedin\.com\/in\//i.test(l)) &&
  lines.some((l) => MAIN.test(l)) &&
  // Its roles' dates end with their length: "(4 years)". A resume that
  // only starts with Contact and links LinkedIn is not one.
  lines.some((l) => roleDates(l) !== undefined);

const plain = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** How well a line matches the profile link: "Ana Lima" and analima-22. */
const linkScore = (line: string, slug: ReadonlyArray<string>) => {
  const words = plain(line)
    .split(/[^a-z]+/)
    .filter((w) => w.length >= 2);
  if (slug.some((t) => t.length >= 4 && t === words.join(''))) return 3;
  return words.filter((w) => slug.includes(w)).length;
};

/**
 * The name, a few lines above the location: the name-like line that best
 * matches the profile link ("linkedin.com/in/jane-example"), the earliest
 * on a tie (the headline is below it); with no match, the one two lines
 * up (a headline between), else the nearest.
 */
const nameIndex = (lines: ReadonlyArray<string>, placeAt: number) => {
  const link = lines.find((l) => /linkedin\.com\/in\//i.test(l)) ?? '';
  const slug = plain(link.split(/linkedin\.com\/in\//i)[1] ?? '').split(
    /[^a-z]+/
  );
  const names: number[] = [];
  for (let j = placeAt - 1; j >= Math.max(1, placeAt - 5); j -= 1)
    if (looksLikeName(lines[j] ?? '', true)) names.push(j);
  let best = -1;
  let top = 0;
  for (const j of names) {
    const score = linkScore(lines[j] ?? '', slug);
    if (score >= top && score > 0) [best, top] = [j, score];
  }
  if (best >= 0) return best;
  return names.find((j) => j <= placeAt - 2) ?? names[0] ?? -1;
};

/** Sidebar sections by heading, contact lines with their labels joined. */
const sidebarOf = (lines: ReadonlyArray<string>) => {
  const out: Record<string, string[]> = {};
  let at = 'Contact';
  for (const line of lines) {
    const text = line.replace(LABEL, '');
    const list = (out[at] ??= []);
    const last = list.length - 1;
    if (SIDEBAR.test(line)) at = line;
    else if (at === 'Contact' && !text) continue;
    // A long link wraps: "www.linkedin.com/in/jane-" then "example-1a2b".
    else if (at === 'Contact' && last >= 0 && /[-/_]$/.test(list[last] ?? ''))
      list[last] = `${list[last]}${text}`;
    else list.push(text);
  }
  return out;
};

/** The resume in a LinkedIn PDF's text, or undefined when it isn't one. */
export const fromLinkedInPdf = (raw: ReadonlyArray<string>) => {
  const lines = raw.filter((l) => !PAGE.test(l));
  const main = lines.findIndex((l) => MAIN.test(l));
  if (main < 2) return undefined;
  const placeAt = PLACE.test(lines[main - 1] ?? '') ? main - 1 : main;
  const nameAt = nameIndex(lines, placeAt);
  if (nameAt < 0) return undefined;
  const side = sidebarOf(lines.slice(1, nameAt));
  const contact = side['Contact'] ?? [];
  const found = basicsOf(contact, contact.join('\n'));
  const reach = {
    email: found.email,
    phone: found.phone,
    url: found.url,
    profiles: found.profiles,
  };
  const sections: Record<string, string[]> = {};
  let at = '';
  for (const line of lines.slice(main)) {
    if (MAIN.test(line)) at = line;
    else (sections[at] ??= []).push(line);
  }
  const place = placeAt < main ? lines[placeAt] : undefined;
  const list = (key: string) => side[key] ?? [];
  return tidy({
    basics: tidy({
      name: lines[nameAt],
      label: lines.slice(nameAt + 1, placeAt).join(' ') || undefined,
      location: place ? { city: place.split(',')[0]?.trim() } : undefined,
      summary: (sections['Summary'] ?? []).join(' ') || undefined,
      ...reach,
    }),
    work: workOf(sections['Experience'] ?? []),
    education: educationOf(sections['Education'] ?? []),
    skills: list('Top Skills').map((name) => ({ name })),
    languages: list('Languages').map((l) => {
      const m = /^(.+?)\s*\((.+)\)$/.exec(l);
      return m ? { language: m[1], fluency: m[2] } : { language: l };
    }),
    certificates: list('Certifications').map((name) => ({ name })),
    awards: list('Honors-Awards').map((title) => ({ title })),
    publications: list('Publications').map((name) => ({ name })),
  });
};
