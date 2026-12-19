import { basicsOf, looksLikeName } from './rulesBasics';
import { dates, tidy, year } from './rulesDates';
import { degreeOf, SCHOOL } from './rulesSchools';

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
const SPAN = '(?:less than a year|\\d+ years?(?: \\d+ months?)?|\\d+ months?)';
const TOTAL = new RegExp(`^${SPAN}$`);
const ROLE = new RegExp(`^(.+?)\\s*\\(${SPAN}\\)$`);
/** "Berlin, Germany", "Greater Boston Area", "Remote": each part capitalised. */
const PLACE =
  /^(\p{Lu}[\p{L} .'-]*(, \p{Lu}[\p{L} .'-]*){1,3}|\p{Lu}[\p{L} .'-]* Area|Remote|Hybrid)$/u;
const BULLET = /^[•▪◦·*\-–]\s*/;

/** The dates of a role's "January 2021 - Present (4 years)" line. */
const roleDates = (line: string | undefined) => {
  const m = ROLE.exec(line ?? '');
  const d = m?.[1] ? dates(m[1]) : undefined;
  return d && !d.before && !d.after ? d : undefined;
};

export const isLinkedInPdf = (lines: ReadonlyArray<string>) =>
  lines[0] === 'Contact' &&
  lines.some((l) => /linkedin\.com\/in\//i.test(l)) &&
  lines.some((l) => MAIN.test(l));

/** A role's text: bullets as highlights, wrapped prose as one summary. */
const described = (lines: ReadonlyArray<string>) => {
  if (!lines.some((l) => BULLET.test(l))) {
    return { summary: lines.join(' ') || undefined };
  }
  const highlights: string[] = [];
  for (const line of lines) {
    const last = highlights.length - 1;
    if (BULLET.test(line) || last < 0)
      highlights.push(line.replace(BULLET, ''));
    else highlights[last] = `${highlights[last]} ${line}`;
  }
  return { highlights };
};

const workOf = (lines: ReadonlyArray<string>) => {
  const at = lines.flatMap((l, i) => (roleDates(l) ? [i] : []));
  let company = '';
  let group = false;
  // Where each role's heading starts: its title, or the company above it.
  const heads = at.map((r) => {
    const above = lines[r - 2];
    if (r >= 3 && TOTAL.test(above ?? '')) {
      company = lines[r - 3] ?? '';
      group = true;
      return { r, company, from: r - 3 };
    }
    // In a company's group, the line above a title is the last role's
    // text unless it reads as a name: short, no closing stop.
    const prose =
      above === undefined ||
      /[.:;!]$/.test(above) ||
      /^\p{Ll}/u.test(above) ||
      above.split(' ').length >= 5 ||
      above.length > 60 ||
      BULLET.test(above) ||
      PLACE.test(above);
    if (above !== undefined && r >= 2 && !(group && prose)) {
      company = above;
      group = false;
      return { r, company, from: r - 2 };
    }
    return { r, company, from: r - 1 };
  });
  return heads.map(({ r, company: name, from }, k) => {
    const end = heads[k + 1]?.from ?? lines.length;
    const after = lines.slice(r + 1, end);
    const where = after[0] !== undefined && PLACE.test(after[0]);
    const d = roleDates(lines[r]);
    return tidy({
      name,
      position: lines[r - 1],
      location: where ? after[0] : undefined,
      startDate: d?.startDate,
      endDate: d?.endDate,
      ...described(where ? after.slice(1) : after),
    });
  });
};

/** "Bachelor of Science - BS, Computer Science · (2013 - 2017)". */
const DEGREE_LINE = /(^|\s)·\s*\(([^()]*)\)$/;

const educationOf = (lines: ReadonlyArray<string>) => {
  const schools: Array<Record<string, unknown>> = [];
  let open = false;
  lines.forEach((line, i) => {
    const dated = DEGREE_LINE.exec(line);
    const next = lines[i + 1];
    const degreeNext = next !== undefined && DEGREE_LINE.test(next);
    if (!dated && (!open || degreeNext || SCHOOL.test(line))) {
      schools.push({ institution: line });
      open = true;
      return;
    }
    const last = schools.at(-1);
    if (!last) return;
    const text = dated ? line.slice(0, dated.index).trim() : line;
    const when = dated?.[2] ?? '';
    const range = dates(when);
    const single = range ? undefined : year(when);
    // "Master of Business Administration - MBA, Finance": the short form goes.
    const degree = text.replace(/\s+-\s+[A-Z][\w.]*(?=,|$)/, '');
    Object.assign(last, degree ? degreeOf(degree) : {}, {
      startDate: range?.startDate,
      endDate: range?.endDate ?? single?.endDate,
    });
    open = false;
  });
  return schools.map(tidy);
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
  let nameAt = -1;
  for (let j = placeAt - 2; j >= Math.max(1, placeAt - 4); j -= 1) {
    if (looksLikeName(lines[j] ?? '')) {
      nameAt = j;
      break;
    }
  }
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
