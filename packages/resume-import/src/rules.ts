import { leaves } from './clean';
import type { Unsure } from './confidence';
import { basicsOf, sectionsOf } from './rulesBasics';
import { dates, tidy } from './rulesDates';
import { educationOf, skillsOf } from './rulesSchools';

const BULLET = /^[•▪◦·*\-–]\s*/;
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

/** A line that can be a company's name: short, capitalised, not a sentence. */
const VERB =
  /^(led|lead|built|managed|developed|created|designed|worked|improved|drove|owned|ran|wrote|shipped|launched|delivered|increased|reduced|cut|grew|advise|supervise|trained|helped|taught|served|handled|prepared|maintained|supported)\b/i;

const companyLine = (line: string) =>
  line.length <= 60 &&
  line.split(' ').length <= 7 &&
  /^[\p{Lu}\d]/u.test(line) &&
  !/[.;:!?]$/.test(line) &&
  !BULLET.test(line) &&
  !VERB.test(line) &&
  !dates(line);

/**
 * Jobs: an entry starts at each line with a date range; its title is before
 * the dates (or the line above), its company after them, in the title, or
 * on the next line. Lines that wrap (start lower case) join the one before.
 */
const workOf = (lines: ReadonlyArray<string>) => {
  const jobs: Array<{ highlights: string[] } & Record<string, unknown>> = [];
  let taken = -1;
  lines.forEach((line, i) => {
    if (i === taken) return;
    const d = dates(line);
    const next = lines[i + 1];
    if (d) {
      const prev = lines[i - 1];
      const head =
        d.before || (prev && !BULLET.test(prev) && !dates(prev) ? prev : '');
      // The company: after the dates, on the next line, or in the title.
      const below = !d.after && next !== undefined && companyLine(next);
      const parsed = d.after
        ? { position: head, name: d.after }
        : below
        ? { position: head, name: next }
        : titleAndPlace(head);
      const name = parsed.name;
      if (below) taken = i + 1;
      const { startDate, endDate } = d;
      jobs.push({
        position: parsed.position,
        name,
        startDate,
        endDate,
        highlights: [],
      });
      return;
    }
    const job = jobs.at(-1);
    // The line above a dates-only line is that entry's heading.
    if (!job || (next && dates(next)?.before === '' && !BULLET.test(line)))
      return;
    const text = line.replace(BULLET, '');
    const last = job.highlights.length - 1;
    if (!BULLET.test(line) && /^\p{Ll}/u.test(text) && last >= 0)
      job.highlights[last] = `${job.highlights[last]} ${text}`;
    else job.highlights.push(text);
  });
  return jobs.map(tidy);
};

/** The fields rules guess where one ends and the next begins. */
const GUESSED =
  /^\/(basics\/(name|label|location\/city)|work\/\d+\/(position|name)|education\/\d+\/(institution|area|studyType))$/;

/**
 * What review asks about: names, titles, companies and schools, which rules
 * split from the lines around them. Emails, phones, links, dates, bullets
 * and skills are copied as written and left out: marking every field (52 on
 * average, 12-13..15) made review a form of the whole resume.
 */
const guessesOf = (resume: unknown): Unsure[] =>
  leaves(resume)
    .filter((path) => GUESSED.test(path))
    .map((path) => ({ path, confidence: 'low' }));

/**
 * A resume read from its text by rules alone, for when the model can't be
 * reached (out of credit or over its spending limit): name, contacts,
 * sections by their headings, jobs and schools by their dates, skills.
 * The fields it guesses are marked low (guessesOf), for review to ask.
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
  return { resume, unsure: guessesOf(resume) };
};
