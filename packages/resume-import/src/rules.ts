import type { Unsure } from './confidence';
import { isoDate } from './dates';
import { basicsOf, sectionsOf } from './rulesBasics';

const MONTH =
  '(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?';
const WHEN = `(${MONTH}\\s+)?(\\d{1,2}/)?(1[89]|20)\\d{2}(-\\d{2})?`;
/** "Jan 2020 – Present", "2019 - 2021", "03/2018 to 06/2020". */
const RANGE = new RegExp(
  `(${WHEN})\\s*(–|—|-|to)\\s*(${WHEN}|present|current|now|today)`,
  'i'
);
const BULLET = /^[•▪◦·*\-–]\s*/;
const SCHOOL =
  /universit|college|school|institut|academy|polytechnic|école|hochschule/i;
const DEGREE =
  /^(b\.?sc?|b\.?a|m\.?sc?|m\.?a|mba|ph\.?d|bachelor|master|associate|diploma|certificate|bs|ms|ba|ma|beng|meng|high school)\b[^,]*/i;

const dates = (line: string) => {
  const m = RANGE.exec(line);
  if (!m) return undefined;
  // Groups: 1 the start (2-6 inside it), 7 the dash, 8 the end.
  const [start = '', end = ''] = [m[1], m[8]];
  return {
    rest: line
      .replace(m[0], '')
      .replace(/[()|,–—-]+\s*$/g, '')
      .replace(/\(\s*\)/g, '')
      .trim(),
    startDate: isoDate(start),
    endDate: /present|current|now|today/i.test(end) ? undefined : isoDate(end),
  };
};

const COMPANY =
  /\b(ltd|inc|llc|gmbh|corp|co\.|company|group|labs|technologies|hospital|bank|university|council|agency|partners|studio|plc|sa|ag)\b/i;
const TITLE =
  /\b(engineer|developer|manager|programmer|designer|analyst|nurse|teacher|director|lead|head|specialist|consultant|assistant|intern|officer|scientist|architect|accountant|associate|representative|coordinator|administrator|technician|writer|editor|chef|electrician|therapist|pharmacist|lawyer|paralegal|recruiter|advocate|founder|owner|president|vp)\b/i;

/** "Engineer, Acme", "Engineer at Acme", "Acme | Engineer": the title by its words. */
const titleAndPlace = (text: string) => {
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

const tidy = <T extends Record<string, unknown>>(o: T) =>
  Object.fromEntries(
    Object.entries(o).filter(
      ([, v]) =>
        v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0)
    )
  );

/** Jobs: an entry starts at each line with a date range. */
const workOf = (lines: ReadonlyArray<string>) => {
  const jobs: Array<Record<string, unknown>> = [];
  lines.forEach((line, i) => {
    const d = dates(line);
    if (d) {
      const before = lines[i - 1];
      const head =
        d.rest ||
        (before && !BULLET.test(before) && !dates(before) ? before : '');
      jobs.push({
        ...titleAndPlace(head),
        startDate: d.startDate,
        endDate: d.endDate,
        highlights: [] as string[],
      });
      return;
    }
    const job = jobs.at(-1);
    const next = lines[i + 1];
    // The line before a dated line is that entry's heading, not a highlight.
    if (
      !job ||
      (next && dates(next) && !BULLET.test(line) && !dates(next)?.rest)
    )
      return;
    (job.highlights as string[]).push(line.replace(BULLET, ''));
  });
  return jobs.map(tidy);
};

/** "Bachelor of Science in Nursing", "BSc Computer Science", "MBA". */
const degreeOf = (text: string) => {
  const [kind = '', field] = text.split(/\s+in\s+/i);
  if (field) return { studyType: kind.trim(), area: field.trim() };
  const short =
    /^(b\.?sc?\.?|m\.?sc?\.?|b\.?a\.?|m\.?a\.?|mba|ph\.?d\.?|beng|meng|bs|ms)\s+(.+)$/i.exec(
      text.trim()
    );
  if (short) return { studyType: short[1], area: short[2] };
  return DEGREE.test(text.trim())
    ? { studyType: text.trim() }
    : { area: text.trim() };
};

const educationOf = (lines: ReadonlyArray<string>) =>
  lines
    .filter((l) => SCHOOL.test(l))
    .map((line) => {
      const d = dates(line);
      const parts = (d?.rest ?? line).split(/\s*,\s*|\s+[–—-]\s+/);
      const institution = parts.find((p) => SCHOOL.test(p));
      const degree = parts.find((p) => p !== institution && p.trim() !== '');
      return tidy({
        institution,
        ...(degree ? degreeOf(degree) : {}),
        startDate: d?.startDate,
        endDate: d?.endDate,
      });
    });

const skillsOf = (lines: ReadonlyArray<string>) =>
  lines.flatMap((line) => {
    const grouped = /^([^:]{2,40}):\s*(.+)$/.exec(line);
    const words = (s: string) =>
      s
        .split(/\s*[,•|;·]\s*/)
        .map((w) => w.replace(BULLET, '').trim())
        .filter((w) => w.length > 0 && w.length <= 40);
    return grouped
      ? [{ name: grouped[1]?.trim(), keywords: words(grouped[2] ?? '') }]
      : words(line).map((name) => ({ name }));
  });

/**
 * A resume read from its text by rules alone, for when the model can't be
 * reached (out of credit or over its spending limit): name, contacts,
 * sections by their headings, jobs and schools by their dates, skills.
 * Every section is marked low, so the review step asks about all of it.
 */
export const fromText = (text: string) => {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const s = sectionsOf(lines);
  const basics = tidy({
    ...basicsOf(s.top, text),
    summary: s.summary.join(' ') || undefined,
  });
  const resume = tidy({
    basics,
    work: workOf(s.work),
    education: educationOf(s.education),
    skills: skillsOf(s.skills),
  });
  // Not a resume unless it found who it is or what they did.
  const b = basics as { name?: unknown; email?: unknown };
  const found =
    b.name ?? b.email ?? (s.work.length + s.education.length > 0 || undefined);
  if (found === undefined) return { resume: {}, unsure: [] as Unsure[] };
  const unsure: Unsure[] = Object.keys(resume).map((key) => ({
    path: `/${key}`,
    confidence: 'low',
  }));
  return { resume, unsure };
};
