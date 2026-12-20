/**
 * How a job's lines read, for workOf in rules.ts: titles, companies and
 * places, and the ways resumes stack them around the dates.
 */
import { TITLE } from './rulesBasics';
import { dates, since } from './rulesDates';
import { splitPlace } from './rulesPlaces';

/** A list item's mark: "•", "▪", "■", "●", "➢", "✓", "-" and the like. */
export const BULLET = /^[•▪◦·*\-–■□●○◆◇►▸▶➢➤✓✔❖]\s*/;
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
      // "Initech — Austin, TX" under a line: a title in Title Case or
      // ending in a title's word ("iOS Developer", "Product manager"), not a
      // highlight with no bullet ("Lead the engineering team", "Partnered
      // with the product manager").
      (!dashedPlace(prev) || HEADED.test(above) || plainTitle(above)) &&
      // "Widgets Ltd", "Blue Cafe", "Globex, USA", "Initech — Austin, TX":
      // not a highlight with no bullet.
      (COMPANY.test(prev) ||
        /^(\p{Lu}[\p{L}\d&.'’-]*\s?)+$/u.test(
          splitPlace(prev, COMPANY)?.name ?? prev
        ))));

/**
 * "iOS Developer", "Senior software engineer": a few words, a capital in
 * the first, ending in a title's word, with no "the" or "with" of a sentence.
 */
const plainTitle = (line: string) => {
  const words = line.split(' ');
  return (
    words.length <= 4 &&
    /\p{Lu}/u.test(words[0] ?? '') &&
    TITLE.test(words.at(-1) ?? '') &&
    !VERB.test(line) &&
    !/\b(the|a|an|with|to|for|and|as|at|in|our|my|on|by|from|into|across)\b/i.test(
      line
    )
  );
};

/** "Initech — Austin, TX", "Acme | Remote": a company, then where. */
export const dashedPlace = (line: string) =>
  /\s[—–|]\s/.test(line) && splitPlace(line, COMPANY) !== undefined;

/**
 * A line read as the last job's highlight that heads the next job: taken
 * back, whole or from the end of a wrapped line ("iOS Developer" starts
 * lower case, so it was joined to the line before).
 */
export const takeBack = (highlights: string[] | undefined, line: string) => {
  const told = highlights?.at(-1);
  if (!highlights || told === undefined) return;
  if (told === line) highlights.pop();
  else if (told.endsWith(` ${line}`))
    highlights[highlights.length - 1] = told.slice(0, -line.length - 1);
};

/** "UI/UX Designer", "Head of Sales": a title's words capitalised. */
const HEADED = /^\p{Lu}\S*( (\p{Lu}\S*|of|and|&|the|for|in|at|to))*$/u;

/** A company with no title words under a short title line. */
/** Title Case or CAPITALS, small words aside: "Head of Marketing", "CTO". */
const TITLE_CASE =
  /^\p{Lu}[\p{L}\d&.'’-]*( (\p{Lu}[\p{L}\d&.'’-]*|of|and|&|the|for|in|at|to))*$/u;

export const titleAbove = (company: string, title: string) =>
  TITLE_CASE.test(title) &&
  !TITLE.test(company) &&
  !/[|,@]/.test(company) &&
  TITLE.test(title) &&
  title.split(' ').length <= 6 &&
  !BULLET.test(title) &&
  !VERB.test(title) &&
  !/[.;:!?]$/.test(title) &&
  !dates(title);

export const europass = (
  line: string,
  after: string,
  prev: string | undefined,
  next: string | undefined
) =>
  // Europass writes dates as numbers and has no title above them
  /^\d/.test(line) &&
  // (the last role, in capitals, is fine).
  (prev === undefined || !TITLE.test(prev) || prev === prev.toUpperCase()) &&
  /^\p{Lu}[\p{L} .'-]*, \p{Lu}[\p{L} .'-]*$/u.test(after) &&
  !COMPANY.test(after) &&
  next !== undefined &&
  next === next.toUpperCase() &&
  /\p{Lu}{2}/u.test(next) &&
  !dates(next);

/** "Bright Media Inc., New York, NY", "Acme — Remote": the company, and where. */
export const placed = (job: {
  position: string | undefined;
  name: string | undefined;
  startDate: string | undefined;
  endDate: string | undefined;
}) => ({
  ...job,
  ...splitPlace(job.name ?? '', COMPANY),
  highlights: [] as string[],
});

/**
 * A range, or a start alone: "Feb 2021" on its own line, beside a title
 * with its company under it ("Senior Engineer Feb 2021" / "Acme"), or
 * beside a company under its title ("Engineer" / "Acme • Feb 2021"),
 * not "Promoted to Lead Engineer in Feb 2021" or "Jan 2020 Hackathon Winner".
 */
export const datedAt = (lines: ReadonlyArray<string>, at: number) => {
  const line = lines[at] ?? '';
  const d = dates(line);
  const s = d ? undefined : since(line);
  if (d || !s) return d;
  if (s.before === '' && s.after === '') return s;
  // "Alpenstack • Feb 2021" under its title: the company, then the start.
  const prev = lines[at - 1];
  // Not a highlight: "Promoted Mar 2020", "Employee of the Month Jun 2019".
  const company =
    s.before !== '' &&
    companyLine(s.before) &&
    !/^\p{L}+ed\b/iu.test(s.before) &&
    !/\bof the\b/i.test(s.before);
  if (company && !s.after && prev !== undefined && titleAbove(s.before, prev))
    return s;
  const next = lines[at + 1];
  return TITLE.test(s.before || s.after) &&
    next !== undefined &&
    companyLine(next) &&
    !TITLE.test(next)
    ? s
    : undefined;
};

/**
 * "Alpenstack 2021 – Present" over "Senior Account Manager": the company
 * before the dates, its title on the line under them: short, no sentence,
 * ending in a title word.
 */
export const companyFirst = (head: string, next: string) =>
  next.split(' ').length <= 8 &&
  !/[.;]$/.test(next) &&
  // Ending in its title word: not "Executive Search Partners".
  TITLE.test(next.split(/\s+/).pop() ?? '') &&
  !TITLE.test(head);
