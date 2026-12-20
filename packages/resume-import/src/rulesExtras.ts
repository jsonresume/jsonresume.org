import { TITLE } from './rulesBasics';
import { dates, tidy, year } from './rulesDates';
import { BULLET } from './rulesLines';

/**
 * The sections after the main ones, read by rules: projects, languages,
 * certificates, awards and interests. Each line (or each item of a list
 * on one line) is an entry; bullets under a project are its highlights.
 */

/** Items of a list on one line, not commas inside brackets. */
export const ITEMS = /\s*[,;•|·](?![^()]*\))\s*/;
/** A link: with its scheme or www., or a lower-case host on a known TLD. */
const URL =
  /\b(?:https?:\/\/|www\.)[^\s()<>]+|(?<![\w.])[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|org|net|io|dev|app|co|ai|me|sh|so|xyz|edu|gov|info|page|site|tech|uk|de|fr|ca|au|in|nl|es|it|eu|ch|se|br|jp)\/[^\s()<>]*/;

/** Lines without bullets, a line starting lower case joined to the one before. */
export const entries = (lines: ReadonlyArray<string>) =>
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
    ? { text: undated(single.before), date: single.endDate }
    : { text, date: undefined };
};

/** What a year leaves behind: "…, Mar", "… (03/", "… ·". */
const undated = (text: string) =>
  text
    .replace(
      /[\s,(·–—-]*(?:\d{1,2}[/.]|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?)?[\s,(·–—-]*$/i,
      ''
    )
    .trim();

/** A certificate's level, not who issued it: "– Associate", "| Level II". */
const LEVEL =
  /^(associate|professional|foundation(al)?( level)?|practitioner|specialty|expert|advanced|(level|part) [ivx\d]+|[ivx]+)$/i;

/** "CompTIA A+, CompTIA" or "Safe Pass – SOLAS": the name and its issuer. */
const issued = (text: string) => {
  // "Scrum Alliance, Inc." is one issuer; "PMP, CSM, ITIL v4" a list.
  const suffixed = /,\s*(Inc|Ltd|LLC|LLP|PLC|GmbH|Corp|Co)\.?$/i.test(text);
  const comma = !suffixed && text.split(/,\s+/).length === 2;
  for (const sep of [...(comma ? [/,\s+/] : []), /\s+[–—|]\s+/]) {
    const parts = text.split(sep);
    const issuer = parts.at(-1)?.trim() ?? '';
    if (
      parts.length > 1 &&
      /^\p{Lu}/u.test(issuer) &&
      issuer.split(' ').length <= 8 &&
      !LEVEL.test(issuer) &&
      // "First Aid, CPR & AED Certified": still the name.
      !/certif|licen[cs]/i.test(issuer) &&
      // "Oracle Certified Professional, Java SE 11 Developer": a role.
      !TITLE.test(issuer)
    )
      return {
        name: text.slice(0, text.lastIndexOf(issuer)).replace(/[\s,–—|]+$/, ''),
        issuer,
      };
  }
  return { name: text };
};

export const certificatesOf = (lines: ReadonlyArray<string>) =>
  entries(lines)
    .map(dated)
    .filter((c) => c.text)
    .map((c) => tidy({ ...issued(c.text), date: c.date }));

export const awardsOf = (lines: ReadonlyArray<string>) =>
  entries(lines)
    .map(dated)
    .filter((a) => a.text)
    .map((a) => tidy({ title: a.text, date: a.date }));

export const interestsOf = (lines: ReadonlyArray<string>) =>
  entries(lines)
    // "I enjoy hiking, reading and photography." is one, not a list.
    .flatMap((l) => (/^(i|my)\b/i.test(l) ? [l] : l.split(ITEMS)))
    .map((name) => name.replace(/\.$/, '').trim())
    .filter(Boolean)
    .map((name) => ({ name }));

/** "Gitlytics | Python, Flask, React | June 2020 – Present". */
const projectOf = (line: string) => {
  const url = URL.exec(line)?.[0]?.replace(/[).,;]+$/, '');
  const range = dates(line);
  const text = (
    range ? [range.before, range.after].filter(Boolean).join(' | ') : line
  )
    .replace(URL, '')
    .replace(/\(\s*\)/g, '')
    .replace(/[\s|–—:(-]+$/, '')
    .trim();
  const [head = '', ...rest] = text.split(/\s+\|\s+/);
  const piped = rest.join(', ').trim();
  const [named = '', ...said] = head.split(/\s+[–—]\s+|\s+-\s+|:\s+/);
  const more = said.join(' – ').trim();
  // "Weather Bot (2021)": the year goes to the dates.
  const single = range ? undefined : year(named);
  const name = single && !single.after ? single.before : named;
  // A stack: after "|", or short comma-separated names, not a sentence.
  const list = (s: string) => s.split(/\s*,\s*/).filter(Boolean);
  const stack =
    more.includes(',') && list(more).every((k) => k.split(' ').length <= 3);
  return {
    name: name.trim(),
    url: url && !/^https?:/i.test(url) ? `https://${url}` : url,
    startDate:
      range?.startDate ?? (name === named ? undefined : single?.endDate),
    endDate: range?.endDate,
    keywords: [...list(piped), ...(stack ? list(more) : [])],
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
    const when = dates(text);
    // The dates on the line under the name.
    if (project && when && !when.before && !when.after && !project.startDate) {
      project.startDate = when.startDate;
      project.endDate = when.endDate;
    } else if (project && BULLET.test(line)) project.highlights.push(text);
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
