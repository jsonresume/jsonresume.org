import { Predicate } from 'effect';

const DATES = ['startDate', 'endDate', 'date', 'releaseDate'];
/**
 * What people write for an end date that hasn't come: themes say Present
 * for none. In the languages hosted resumes use ("Presente" showed Invalid
 * Date in even, professional and sidebar, 2026-12-09).
 */
const ONGOING =
  /^(present|current|currently|now|ongoing|today|till date|to date|till now|presente|actual|actualidad|actualmente|atual|atualmente|attuale|heute|aujourd'hui|en cours|obecnie|heden|nu)$/i;
/**
 * A date with a note after it ("2020-05 (expected)", "2026 - Maestrando",
 * "2019, 2020"): themes that parse it showed Invalid Date; the date stays.
 */
const NOTED = /^(\d{4}(?:-\d{2}){0,2})(?:\s*[,(]|\s+[-–—]\s*[^\d\s])/;

/**
 * Dates as themes read them: blank ones and an end written as a word
 * ("Present", 28 people) go, so a theme says Present instead of Invalid
 * Date; a timestamp keeps its day (2006-03-01T00:00:00.000Z).
 */
/** Two dates in one field: "2012-2014", "2009 – 2026", "2020-05 - 2021-06". */
const YEARS = /^(\d{4}(?:-\d{2}){0,2})\s*[-–—]\s*(\d{4}(?:-\d{2}){0,2})$/;

/**
 * A date that doesn't exist, as people write a month's end: "2020-06-31"
 * (72 hosted resumes, 2026-12-10). JavaScript reads it as the next month
 * (July) and moment as Invalid date; it becomes the month's last day. A
 * month past 12 keeps only the year, a day 00 only the month.
 */
const real = (date: string): string => {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(date);
  if (!m) return date;
  const [year, month, day] = [m[1] ?? '', Number(m[2]), m[3]];
  if (month < 1 || month > 12) return year;
  if (day === undefined) return date;
  if (Number(day) < 1) return `${year}-${m[2]}`;
  const last = new Date(Date.UTC(Number(year), month, 0)).getUTCDate();
  return Number(day) > last ? `${year}-${m[2]}-${last}` : date;
};

export const withDates = (out: Record<string, unknown>) => {
  // A range written in one end, which themes that format dates fail on
  // (pumpkin stops): its years become the start and the end.
  for (const key of ['startDate', 'endDate']) {
    const value = out[key];
    const range = Predicate.isString(value) ? YEARS.exec(value.trim()) : null;
    if (!range) continue;
    const other = key === 'startDate' ? 'endDate' : 'startDate';
    const [from, to] = [range[1], range[2]];
    const present = out[other];
    out[key] = key === 'startDate' ? from : to;
    if (!Predicate.isString(present) || !present.trim())
      out[other] = key === 'startDate' ? to : from;
  }
  for (const key of DATES) {
    const value = out[key];
    if (!Predicate.isString(value)) continue;
    const date = value.trim();
    const noted = NOTED.exec(date)?.[1];
    // A word with no number in it ("Recent") is no date: Invalid Date.
    if (
      !date ||
      !/\p{Nd}/u.test(date) ||
      (key === 'endDate' && ONGOING.test(date))
    )
      delete out[key];
    else if (noted) out[key] = real(noted);
    else
      out[key] = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z?$/.test(date)
        ? real(date.slice(0, 10))
        : real(value);
  }
};

/**
 * The resume without the dates no date parser reads ("2021-2022" as one
 * date, "2022-13-01"): only for a theme that failed with them (pumpkin
 * stops on any), so the page shows without those dates instead of an
 * error. Undefined when there were none to take out.
 */
export const withoutUnreadableDates = (
  resume: Record<string, unknown>
): Record<string, unknown> | undefined => {
  let changed = false;
  const out: Record<string, unknown> = { ...resume };
  for (const [section, value] of Object.entries(resume)) {
    if (!Array.isArray(value)) continue;
    out[section] = value.map((entry: unknown) => {
      if (!Predicate.isObject(entry)) return entry;
      const kept: Record<string, unknown> = { ...entry };
      for (const key of DATES) {
        const date = kept[key];
        if (Predicate.isString(date) && Number.isNaN(Date.parse(date))) {
          delete kept[key];
          changed = true;
        }
      }
      return kept;
    });
  }
  return changed ? out : undefined;
};
