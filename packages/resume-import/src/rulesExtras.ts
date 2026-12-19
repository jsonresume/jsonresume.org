import { dates, tidy, year } from './rulesDates';

/**
 * The sections after the main ones, read by rules: projects, languages,
 * certificates, awards and interests. Each line (or each item of a list
 * on one line) is an entry; bullets under a project are its highlights.
 */

const BULLET = /^[•▪◦·*\-–]\s*/;
/** Items of a list on one line, not commas inside brackets. */
const ITEMS = /\s*[,;•|·](?![^()]*\))\s*/;
const URL = /\b(?:https?:\/\/|www\.)\S+|\b[\w-]+(?:\.[\w-]+)+\/\S*/i;

/** Lines without bullets, a line starting lower case joined to the one before. */
const entries = (lines: ReadonlyArray<string>) =>
  lines.reduce<string[]>((out, line) => {
    const text = line.replace(BULLET, '').trim();
    const last = out.length - 1;
    if (!text) return out;
    if (!BULLET.test(line) && /^\p{Ll}/u.test(text) && last >= 0)
      out[last] = `${out[last]} ${text}`;
    else out.push(text);
    return out;
  }, []);

/** "AWS Certified Developer, 2022": the text and its date, if any. */
const dated = (text: string) => {
  const range = dates(text);
  if (range)
    return {
      text: [range.before, range.after].filter(Boolean).join(' '),
      date: range.startDate,
    };
  const single = year(text);
  return single && !single.after
    ? { text: single.before, date: single.endDate }
    : { text, date: undefined };
};

export const certificatesOf = (lines: ReadonlyArray<string>) =>
  entries(lines)
    .map(dated)
    .filter((c) => c.text)
    .map((c) => tidy({ name: c.text, date: c.date }));

export const awardsOf = (lines: ReadonlyArray<string>) =>
  entries(lines)
    .map(dated)
    .filter((a) => a.text)
    .map((a) => tidy({ title: a.text, date: a.date }));

export const interestsOf = (lines: ReadonlyArray<string>) =>
  entries(lines)
    .flatMap((l) => l.split(ITEMS))
    .map((name) => name.replace(/\.$/, '').trim())
    .filter(Boolean)
    .map((name) => ({ name }));

/** Spoken languages, so a "Languages" list of Java and Python stays skills. */
const SPOKEN = new Set(
  `english spanish french german italian portuguese chinese mandarin cantonese japanese korean hindi arabic russian dutch swedish norwegian danish finnish polish czech slovak hungarian romanian bulgarian greek turkish hebrew persian farsi urdu bengali bangla punjabi tamil telugu marathi gujarati kannada malayalam vietnamese thai indonesian malay tagalog filipino swahili ukrainian serbian croatian bosnian slovenian lithuanian latvian estonian catalan basque galician irish welsh afrikaans amharic yoruba hausa igbo zulu nepali sinhala burmese khmer mongolian kazakh uzbek azerbaijani georgian armenian albanian macedonian icelandic maltese luxembourgish latin español espanol français francais deutsch italiano português portugues nederlands`.split(
    ' '
  )
);

/**
 * "English (Native)", "Spanish – B2", "German: fluent", "French, Italian".
 * Undefined when the list isn't spoken languages.
 */
export const languagesOf = (lines: ReadonlyArray<string>) => {
  const read = entries(lines)
    .flatMap((l) => l.split(ITEMS))
    .map((item) => {
      const m =
        /^([\p{L}]+(?: [\p{L}]+)?)\s*(?:\(([^)]+)\)|[:–—-]\s*(.+))?$/u.exec(
          item.trim()
        );
      return m?.[1]
        ? tidy({ language: m[1], fluency: (m[2] ?? m[3])?.trim() })
        : undefined;
    });
  const spoken = read.filter(
    (l): l is { language: string } =>
      typeof l?.['language'] === 'string' &&
      SPOKEN.has(l['language'].toLowerCase().split(' ')[0] ?? '')
  );
  return spoken.length > 0 && spoken.length * 2 >= read.length
    ? spoken
    : undefined;
};

/** "Gitlytics | Python, Flask, React | June 2020 – Present". */
const projectOf = (line: string) => {
  const url = URL.exec(line)?.[0];
  const range = dates(line);
  const text = (
    range ? [range.before, range.after].filter(Boolean).join(' | ') : line
  )
    .replace(URL, '')
    .replace(/[\s|–—:(-]+$/, '')
    .trim();
  const [name = '', ...rest] = text.split(/\s+[|–—]\s+|\s+-\s+|:\s+/);
  const more = rest.join(' – ').trim();
  // A stack: short comma-separated names, not a sentence.
  const stack =
    more.includes(',') &&
    more.split(/\s*,\s*/).every((k) => k.split(' ').length <= 3);
  return {
    name: name.trim(),
    url: url && !/^https?:/i.test(url) ? `https://${url}` : url,
    startDate: range?.startDate,
    endDate: range?.endDate,
    keywords: stack ? more.split(/\s*,\s*/) : undefined,
    description: stack ? undefined : more || undefined,
    highlights: [] as string[],
  };
};

export const projectsOf = (lines: ReadonlyArray<string>) => {
  const projects: Array<ReturnType<typeof projectOf>> = [];
  for (const line of lines) {
    const text = line.replace(BULLET, '').trim();
    const project = projects.at(-1);
    if (!text) continue;
    const last = (project?.highlights.length ?? 0) - 1;
    if (project && BULLET.test(line)) project.highlights.push(text);
    else if (project && /^\p{Ll}/u.test(text) && last >= 0)
      project.highlights[last] = `${project.highlights[last]} ${text}`;
    else if (
      project &&
      project.highlights.length === 0 &&
      !project.description &&
      (text.length > 60 || /[.!]$/.test(text))
    )
      project.description = text;
    else projects.push(projectOf(text));
  }
  return projects.filter((p) => p.name).map(tidy);
};
