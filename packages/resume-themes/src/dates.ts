import { Predicate } from 'effect';

const DATES = ['startDate', 'endDate', 'date', 'releaseDate'];
/** What people write for an end date that hasn't come: themes say Present for none. */
const ONGOING = /^(present|current|now|ongoing|today)$/i;

/**
 * Dates as themes read them: blank ones and an end written as a word
 * ("Present", 28 people) go, so a theme says Present instead of Invalid
 * Date; a timestamp keeps its day (2006-03-01T00:00:00.000Z).
 */
export const withDates = (out: Record<string, unknown>) => {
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
