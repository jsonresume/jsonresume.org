/**
 * The name, headline and contacts when the top has none: a header drawn
 * after a sidebar's lists ("LANGUAGES ▪ French", then "Noah Fischer" /
 * "ACCOUNT MANAGER"), or in the middle of the work history, as PDFs that
 * paint the page out of order give it.
 */
import { EMAIL, PHONE, TITLE, looksLikeName } from './rulesBasics';
import { headingOf } from './rulesSections';

/** Schools, certificates and groups that read like a two-word name. */
const NOT_A_PERSON =
  /\b(university|college|school|institute|academy|certified|certificate|certification|award|prize|group|team|labs?|inc|ltd|llc|gmbh|corp|company)\b/i;

/** A headline: a few words ending in a title ("ACCOUNT MANAGER"), no list. */
const headline = (line: string) =>
  line.length <= 60 &&
  line.split(/\s+/).length <= 5 &&
  !/[,;•·|]/.test(line) &&
  TITLE.test(line.split(/\s+/).pop() ?? '');

/** A contact line under a header; not a date range ("2015 - 2018"). */
const contact = (line: string) =>
  EMAIL.test(line) ||
  /https?:\/\/|www\.|linkedin|github/i.test(line) ||
  (PHONE.test(line) && !/\b(19|20)\d{2}\b/.test(line));

/** An email made from the name ("rachel.t@…" for Rachel Thompson). */
const theirs = (name: string, line: string) => {
  const local = (EMAIL.exec(line)?.[0] ?? '').split('@')[0]?.toLowerCase();
  const plain = (w: string) =>
    w.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  return (
    local !== undefined &&
    name.split(/\s+/).some((w) => w.length >= 3 && local.includes(plain(w)))
  );
};

/**
 * A whole-line name with a headline under it, below the first heading:
 * after a sidebar's lists only when the main column's first heading
 * follows (Profile, Experience); elsewhere only with the person's own email
 * under it. Never under References. The lines without the header's.
 */
export const lateName = (lines: ReadonlyArray<string>) => {
  let section: string | undefined;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const heading = headingOf(line);
    if (heading) section = heading;
    const next = lines[i + 1] ?? '';
    const under = lines[i + 2] ?? '';
    const found =
      section !== undefined &&
      section !== 'other' &&
      !heading &&
      looksLikeName(line) &&
      !NOT_A_PERSON.test(line) &&
      headline(next) &&
      (['summary', 'work'].includes(headingOf(under) ?? '') ||
        theirs(line, under));
    if (!found) continue;
    let end = i + 2;
    while (end < lines.length && contact(lines[end] ?? '')) end++;
    return {
      block: lines.slice(i, end),
      rest: [...lines.slice(0, i), ...lines.slice(end)],
    };
  }
  return undefined;
};
