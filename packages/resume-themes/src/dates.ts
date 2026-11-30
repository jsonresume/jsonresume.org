import { Predicate } from 'effect';

const DATES = ['startDate', 'endDate', 'date', 'releaseDate'];
/** What people write for an end date that hasn't come: themes say Present for none. */
const ONGOING = /^(present|current|now|ongoing|today)$/i;

/**
 * Dates as themes read them: blank ones and an end written as a word
 * ("Present", 28 people) go, so a theme says Present instead of Invalid
 * Date; a timestamp keeps its day (2006-03-01T00:00:00.000Z).
 */
/** Two years in one field: "2012-2014", "2009 – 2026". */
const YEARS = /^(\d{4})\s*[-–—]\s*(\d{4})$/;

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
    if (!date || (key === 'endDate' && ONGOING.test(date))) delete out[key];
    else
      out[key] = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z?$/.test(date)
        ? date.slice(0, 10)
        : value;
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
