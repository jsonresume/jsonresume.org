/**
 * How a job's lines read, for workOf in rules.ts: titles, companies and
 * places, and the ways resumes stack them around the dates.
 */
import { TITLE } from './rulesBasics';
import { dates } from './rulesDates';

export const BULLET = /^[•▪◦·*\-–]\s*/;
const COMPANY =
  /\b(ltd|inc|llc|gmbh|corp|co\.|company|group|labs|technologies|hospital|bank|university|council|agency|partners|studio|plc|sa|ag)\b/i;

/** "Engineer, Acme", "Engineer at Acme", "Acme | Engineer": the title by its words. */
export const titleAndPlace = (text: string) => {
  const parts = text
    .split(/\s+at\s+|\s*[,|@]\s+|\s+[–—-]\s+/i)
    .map((p) => p.trim())
    .filter(Boolean);
  const [a, ...rest] = parts;
  const b = rest.join(', ') || undefined;
  const swap =
    a !== undefined &&
    b !== undefined &&
    (COMPANY.test(a) || (!TITLE.test(a) && TITLE.test(b)));
  return swap ? { position: b, name: a } : { position: a, name: b };
};

/** A line that can be a company's name: short, capitalised, not a sentence. */
const VERB =
  /^(led|lead|built|managed|developed|created|designed|worked|improved|drove|owned|ran|wrote|shipped|launched|delivered|increased|reduced|cut|grew|advise|supervise|trained|helped|taught|served|handled|prepared|maintained|supported)\b/i;

export const companyLine = (line: string) =>
  line.length <= 60 &&
  line.split(' ').length <= 7 &&
  /^[\p{Lu}\d]/u.test(line) &&
  !/[.;:!?]$/.test(line) &&
  !BULLET.test(line) &&
  !VERB.test(line) &&
  !dates(line);

/** LinkedIn's "Acme Corp · Full-time": the company, and how they worked there. */
export const KIND =
  /\s*·\s*(full-time|part-time|contract|self-employed|freelance|internship|apprenticeship|seasonal|temporary)$/i;

/**
 * "Title / Company / dates", as LinkedIn and many documents stack them: the
 * title two lines up when it reads as one and the line between is a company.
 */
export const stacked = (above: string | undefined, prev: string | undefined) =>
  above !== undefined &&
  prev !== undefined &&
  !BULLET.test(above) &&
  !dates(above) &&
  above.length <= 80 &&
  !/[.;:!?]$/.test(above) &&
  (KIND.test(prev) ||
    (TITLE.test(above) &&
      above.split(' ').length <= 6 &&
      !TITLE.test(prev) &&
      companyLine(prev) &&
      // "Widgets Ltd", "Blue Cafe": not a highlight with no bullet.
      (COMPANY.test(prev) || /^(\p{Lu}[\p{L}\d&.'’-]*\s?)+$/u.test(prev))));

/** A company with no title words under a short title line. */
export const titleAbove = (company: string, title: string) =>
  !TITLE.test(company) &&
  !/[|,@]/.test(company) &&
  TITLE.test(title) &&
  title.split(' ').length <= 6 &&
  !BULLET.test(title) &&
  !VERB.test(title) &&
  !/[.;:!?]$/.test(title) &&
  !dates(title);

export const europass = (after: string, next: string | undefined) =>
  /^\p{Lu}[\p{L} .'-]*, \p{Lu}[\p{L} .'-]*$/u.test(after) &&
  !COMPANY.test(after) &&
  next !== undefined &&
  next === next.toUpperCase() &&
  /\p{Lu}{2}/u.test(next) &&
  !dates(next);

/** "Bright Media Inc., New York, NY": the company, and where. */
export const placed = (job: {
  position: string | undefined;
  name: string | undefined;
  startDate: string | undefined;
  endDate: string | undefined;
}) => {
  const m = /^(.+?),\s*([^,]+,\s*[A-Z]{2})$/.exec(job.name ?? '');
  return {
    ...job,
    ...(m && { name: m[1], location: m[2] }),
    highlights: [] as string[],
  };
};
