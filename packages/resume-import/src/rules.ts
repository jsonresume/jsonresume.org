import { leaves } from './clean';
import type { Unsure } from './confidence';
import { basicsOf } from './rulesBasics';
import { lateName } from './rulesLateName';
import { sectionsOf } from './rulesSections';
import { dates, tidy } from './rulesDates';
import {
  awardsOf,
  certificatesOf,
  entries,
  interestsOf,
  ITEMS,
  projectsOf,
} from './rulesExtras';
import { languagesOf } from './rulesLanguages';
import {
  BULLET,
  companyLine,
  datedAt,
  europass,
  KIND,
  placed,
  stacked,
  takeBack,
  titleAbove,
  titleAndPlace,
} from './rulesLines';
import { fromLinkedInPdf, isLinkedInPdf } from './rulesLinkedIn';
import { educationOf, skillsOf } from './rulesSchools';
/**
 * Jobs: an entry starts at each line with a date range; its title is before
 * the dates (or the line above), its company after them, in the title, or
 * on the next line. Lines that wrap (start lower case) join the one before.
 */
const workOf = (lines: ReadonlyArray<string>) => {
  const dated = (at: number) => datedAt(lines, at);
  const jobs: Array<{ highlights: string[] } & Record<string, unknown>> = [];
  let taken = -1;
  lines.forEach((line, i) => {
    if (i === taken) return;
    const d = dated(i);
    const next = lines[i + 1];
    if (d) {
      const prev = lines[i - 1];
      const above = lines[i - 2];
      const { startDate, endDate } = d;
      if (!d.before && !d.after && prev && above && stacked(above, prev)) {
        // The title was read as the last job's line: it is this one's.
        takeBack(jobs.at(-1)?.highlights, above);
        const name = prev.replace(KIND, '');
        jobs.push(placed({ position: above, name, startDate, endDate }));
        return;
      }
      // "Stripe | 2021 - Present" under its title: the title is the line above.
      if (d.before && !d.after && prev && titleAbove(d.before, prev)) {
        const last = jobs.at(-1);
        if (last?.highlights.at(-1) === prev) last.highlights.pop();
        jobs.push(
          placed({ position: prev, name: d.before, startDate, endDate })
        );
        return;
      }
      // Europass: "01/03/2019 – CURRENT Berlin, Germany", then the role in
      // capitals on the next line ("PRODUCT DESIGNER ACME GMBH").
      if (!d.before && europass(line, d.after, prev, next)) {
        taken = i + 1;
        const role = titleAndPlace(next ?? '');
        jobs.push({
          ...placed({ ...role, startDate, endDate }),
          location: d.after,
        });
        return;
      }
      const head =
        d.before || (prev && !BULLET.test(prev) && !dated(i - 1) ? prev : '');
      // The company: after the dates, on the next line, or in the title.
      // Not when it heads the next entry (a dates-only line under it).
      const below =
        !d.after &&
        next !== undefined &&
        companyLine(next) &&
        dated(i + 2)?.before !== '';
      const parsed = d.after
        ? { position: head, name: d.after }
        : below
        ? { position: head, name: next }
        : titleAndPlace(head);
      const name = parsed.name;
      if (below) taken = i + 1;
      jobs.push(
        placed({ position: parsed.position, name, startDate, endDate })
      );
      return;
    }
    const job = jobs.at(-1);
    // The line above a dates-only line is that entry's heading.
    if (!job || (next && dated(i + 1)?.before === '' && !BULLET.test(line)))
      return;
    const text = line.replace(BULLET, '');
    const last = job.highlights.length - 1;
    if (!BULLET.test(line) && /^\p{Ll}/u.test(text) && last >= 0)
      job.highlights[last] = `${job.highlights[last]} ${text}`;
    else job.highlights.push(text);
  });
  return jobs.map(tidy);
};

/**
 * No headings it knows ("Where I've worked", or none at all): the jobs
 * start at the first line with a date range, or the line above it, rather
 * than every line being read as the top's name and contacts.
 */
const withoutHeadings = (s: ReturnType<typeof sectionsOf>) => {
  if (s.work.length + s.education.length > 0) return s;
  const at = s.top.findIndex((line) => dates(line));
  const first = s.top[at];
  const from = first === undefined ? -1 : dates(first)?.before ? at : at - 1;
  if (from < 1) return s;
  return { ...s, top: s.top.slice(0, from), work: s.top.slice(from) };
};

/**
 * "📍 Austin, TX", "📆 2019 – 2021": emoji in front of a line, as Word
 * templates put them, aren't its words. Only emoji shown as pictures: "▪"
 * and "■" are bullets, "©" is text.
 */
const ICONS =
  /^(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}\u{FE0F}|\u{200D}|\u{FE0F}|\s)+(?=\S)/u;

/** "---", "______": a dividing line typed out, not text. */
const RULE = /^[-–—_=~*]{3,}$/;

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
    .map((l) => l.trim().replace(ICONS, ''))
    .filter((l) => l && !RULE.test(l));
  const linkedIn = isLinkedInPdf(lines) ? fromLinkedInPdf(lines) : undefined;
  if (linkedIn) return { resume: linkedIn, unsure: guessesOf(linkedIn) };
  const read = withoutHeadings(sectionsOf(lines));
  const found = basicsOf(read.top, text);
  const late = found.name ? undefined : lateName(lines);
  const s = late ? withoutHeadings(sectionsOf(late.rest)) : read;
  const header = late && basicsOf(late.block, text);
  const basics = tidy({
    ...found,
    ...header,
    profiles: [...found.profiles, ...(header?.profiles ?? [])],
    summary: s.summary.join(' ') || undefined,
  });
  // A "Languages" list's Java and Python are skills.
  const spoken = languagesOf(
    entries(s.languages).flatMap((l) => l.split(ITEMS))
  );
  const resume = tidy({
    basics,
    work: workOf(s.work),
    education: educationOf(s.education),
    skills: skillsOf(
      spoken.rest.length > 0 ? [...s.skills, spoken.rest.join(', ')] : s.skills
    ),
    projects: projectsOf(s.projects),
    languages: spoken.languages,
    certificates: certificatesOf(s.certificates),
    awards: awardsOf(s.awards),
    volunteer: workOf(s.volunteer).map(({ name, ...v }) =>
      tidy({ organization: name, ...v })
    ),
    interests: interestsOf(s.interests),
  });
  // Not a resume unless it found who it is or what they did.
  const b = basics as { name?: unknown; email?: unknown };
  const who =
    b.name ?? b.email ?? (s.work.length + s.education.length > 0 || undefined);
  if (who === undefined) return { resume: {}, unsure: [] as Unsure[] };
  return { resume, unsure: guessesOf(resume) };
};
