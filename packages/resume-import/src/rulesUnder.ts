/**
 * Jobs whose heading isn't where workOf in rules.ts first looks: under a
 * dates-only line, or with no section heading at all.
 */
import { TITLE } from './rulesBasics';
import { dates } from './rulesDates';
import { BULLET, companyLine } from './rulesLines';
import type { sectionsOf } from './rulesSections';

/** Titles TITLE leaves out: "Founder & CEO", "VP Sales", "Partner". */
const EXECUTIVE = /\b(c[a-z]o|s?vp|evp|partner|principal|chief)\b/i;

/** "Engineering Manager at Fieldwise", "Designer @ Acme": a title and its company. */
const AT = /\s(?:at|@)\s/i;

/**
 * "Jan 2021 – Current" over "Engineering Manager at Fieldwise": the dates
 * on a line of their own, the title and company on the line under them.
 * Only when the line above isn't a heading for them: none, a bullet, or a
 * sentence (the last job's highlight), so "Engineer" / dates / "at Acme"
 * layouts stay as they were.
 */
export const headUnder = (
  d: { before: string; after: string },
  prev: string | undefined,
  next: string | undefined
) => {
  if (d.before !== '' || d.after !== '' || next === undefined) return;
  if (!AT.test(next) || !companyLine(next.replace(AT, ' '))) return;
  const heading = prev !== undefined && !BULLET.test(prev) && companyLine(prev);
  if (heading) return;
  // At its last "at": "Head of Growth at Acme", "Senior Engineer, then Lead at Acme".
  const at = [...next.matchAll(/\s(?:at|@)\s/gi)].at(-1)?.index ?? -1;
  const position = next.slice(0, at).trim();
  const name = next.slice(at).replace(AT, '').trim();
  // A title as written: not "Presented at KubeCon 2022", "Hired 5
  // engineers at Acme" or "Leeds University at Bramley Campus".
  const title =
    (TITLE.test(position) || EXECUTIVE.test(position)) && titled(position);
  return title && name ? { position, name } : undefined;
};

/**
 * "Engineering Manager", "Head of Product": a title as written, under a
 * dates-only line with its company above. Not a highlight that ends in a
 * title word: "Partnered with the product manager".
 */
export const titled = (line: string) =>
  !/^\p{L}+ed\b/iu.test(line) &&
  line
    .split(/\s+/)
    .every(
      (w) =>
        /^[\p{Lu}\d&(]/u.test(w) ||
        /^(of|and|for|the|then|de|du|des|y|e|und)$/.test(w)
    );

/**
 * No headings it knows ("Where I've worked", or none at all): the jobs
 * start at the first line with a date range, or the line above it, rather
 * than every line being read as the top's name and contacts.
 */
export const withoutHeadings = (s: ReturnType<typeof sectionsOf>) => {
  if (s.work.length + s.education.length > 0) return s;
  const at = s.top.findIndex((line) => dates(line));
  const first = s.top[at];
  const from = first === undefined ? -1 : dates(first)?.before ? at : at - 1;
  if (from < 1) return s;
  return { ...s, top: s.top.slice(0, from), work: s.top.slice(from) };
};
