import { isoDate } from './dates';

const MONTH =
  '(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?';
const WHEN = `(${MONTH}\\s+)?(\\d{1,2}[/.]){0,2}(1[89]|20)\\d{2}(-\\d{2})?`;
/** Still there: "Present", "Ongoing", "Till Date" (common in India). */
const OPEN =
  'present|current|now|today|ongoing|(?:till|until|to)\\s+(?:date|now)|date\\b';
/** "Jan 2020 – Present", "2019 - 2021", "03/2018 to 06/2020". */
const RANGE = new RegExp(`(${WHEN})\\s*(–|—|-|to)\\s*(${WHEN}|${OPEN})`, 'i');
/** LinkedIn's length after the dates: "· 4 yrs 11 mos", "· 1 yr". */
const LENGTH = /^[·•]?\s*(\d+\s*(yrs?|mos?|years?|months?)\s*)+$/i;

/**
 * A date range in a line, with the text before it and after it (themes
 * print "Engineer Feb 2022 – Present", sometimes run into the company:
 * "…Jan 2022Banco Meridia").
 */
export const dates = (line: string) => {
  const m = RANGE.exec(line);
  if (!m) return undefined;
  // Groups: 1 the start (2-6 inside it), 7 the dash, 8 the end.
  const [start = '', end = ''] = [m[1], m[8]];
  // A word, not the start of one: "2019 – Presentation Lead", "– Nowak".
  const rest = line.charAt(m.index + m[0].length);
  if (/^[a-z]/i.test(end) && /[a-z]/.test(rest)) return undefined;
  return {
    before: line
      .slice(0, m.index)
      .replace(/[\s(|,–—-]+$/, '')
      .trim(),
    after: line
      .slice(m.index + m[0].length)
      .replace(/^[\s)|,·–—-]+/, '')
      .replace(LENGTH, '')
      .trim(),
    startDate: isoDate(start),
    endDate: new RegExp(`^(${OPEN})$`, 'i').test(end)
      ? undefined
      : isoDate(end),
  };
};

/** A single year closing a line: "Until 2019", "2019", "2019BSc …". */
export const year = (line: string) => {
  const m = /\s*(until\s+|to\s+|class of\s+)?((1[89]|20)\d{2})(?!\d)/i.exec(
    line
  );
  return m
    ? {
        before: line
          .slice(0, m.index)
          .replace(/[\s(|,–—-]+$/, '')
          .trim(),
        after: line
          .slice(m.index + m[0].length)
          .replace(/^[\s)|,·–—-]+/, '')
          .trim(),
        endDate: isoDate(m[2] ?? ''),
      }
    : undefined;
};

export const tidy = <T extends Record<string, unknown>>(o: T) =>
  Object.fromEntries(
    Object.entries(o).filter(
      ([, v]) =>
        v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0)
    )
  );
