import { dates, tidy, year } from './rulesDates';
import { degreeOf, SCHOOL } from './rulesSchools';

/** Roles and schools of a LinkedIn "Save to PDF" profile (rulesLinkedIn). */

const SPAN = '(?:less than a year|\\d+ years?(?: \\d+ months?)?|\\d+ months?)';
const TOTAL = new RegExp(`^${SPAN}$`);
const ROLE = new RegExp(`^(.+?)\\s*\\(${SPAN}\\)$`);
/** "Berlin, Germany", "Greater Boston Area", "Remote": each part capitalised. */
export const PLACE =
  /^(\p{Lu}[\p{L} .'-]*(, \p{Lu}[\p{L} .'-]*){1,3}|\p{Lu}[\p{L} .'-]* Area|Remote|Hybrid)$/u;
const BULLET = /^[•▪◦·*\-–]\s*/;
/** A closing stop that ends a company's name, not a sentence. */
const SUFFIX = /\b(Inc|Ltd|Co|Corp|Bros|S\.A|N\.V|L\.L\.C)\.$/i;

/** The dates of a role's "January 2021 - Present (4 years)" line. */
export const roleDates = (line: string | undefined) => {
  const m = ROLE.exec(line ?? '');
  const d = m?.[1] ? dates(m[1]) : undefined;
  return d && !d.before && !d.after ? d : undefined;
};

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

/**
 * Whether the line above a title is not its company. LinkedIn prints a
 * company over every role outside a group, so there it always is. In a
 * group ("Acme" over "3 years 2 months", then its roles) it is the last
 * role's text or place unless it reads as a name: a company after the
 * group.
 */
const notCompany = (
  lines: ReadonlyArray<string>,
  r: number,
  group: boolean
) => {
  const above = lines[r - 2];
  if (above === undefined || roleDates(above)) return true;
  if (!group) return false;
  return (
    (/[.:;!]$/.test(above) && !SUFFIX.test(above)) ||
    // "and cut costs": a sentence going on, not "eBay" or "iRobot".
    /^\p{Ll}+(\s|$)/u.test(above) ||
    BULLET.test(above) ||
    above.length > 60 ||
    above.split(' ').length >= 5 ||
    PLACE.test(above)
  );
};

export const workOf = (lines: ReadonlyArray<string>) => {
  const at = lines.flatMap((l, i) => (roleDates(l) ? [i] : []));
  let company = '';
  let group = false;
  // Where each role's heading starts: its title, or the company above it.
  const heads = at.map((r) => {
    if (r >= 3 && TOTAL.test(lines[r - 2] ?? '')) {
      company = lines[r - 3] ?? '';
      group = true;
      return { r, company, from: r - 3 };
    }
    if (r >= 2 && !notCompany(lines, r, group)) {
      company = lines[r - 2] ?? '';
      group = false;
      return { r, company, from: r - 2 };
    }
    if (!group) company = '';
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

export const educationOf = (lines: ReadonlyArray<string>) => {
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
