/**
 * A dated line with no date: elegant writes "Published on: undefined" for
 * a publication without a releaseDate, and "Issued on:" or "Awarded on:"
 * with nothing after it for a certificate or award without one.
 */
const MISSING_DATE_LINE =
  /<p class="text-muted"><small>(?:Published|Issued|Awarded) on: (?:undefined)?\s*<\/small><\/p>/g;

/**
 * elegant reads dates with moment, which writes "Invalid date" for one it
 * can't read ("Present", "", "YYYY-MM-DD"): 27 of 3,559 public resumes
 * showed it on 2026-12-07 (and one macchiato). A line with no date it could read goes; a range
 * with one keeps that one.
 */
const ELEGANT_UNDATED =
  /<p class="text-muted(?: clear-margin)?"><small>(?:(?:Published|Issued|Awarded) on: Invalid date|Invalid date - (?:Invalid date|Present))<\/small><\/p>/g;
const ELEGANT_NO_START = /<small>Invalid date - ([^<]+)<\/small>/g;
const ELEGANT_NO_END = /<small>([^<]+) - Invalid date<\/small>/g;

/** macchiato the same, in spans: `<span class="startDate">…` then endDate. */
const SPAN_START = '<span class="startDate">Invalid date</span>\\s*';
const SPAN_UNDATED = new RegExp(
  `${SPAN_START}<span class="endDate"> - (?:Invalid date|Present)</span>`,
  'g'
);
const SPAN_NO_START = new RegExp(
  `${SPAN_START}<span class="endDate"> - ([^<]+)</span>`,
  'g'
);
const SPAN_NO_END = /<span class="endDate"> - Invalid date<\/span>/g;

/**
 * Dates a theme couldn't read, taken out of its HTML. Some themes (even)
 * print every entry's date range, so an entry without a start date showed
 * "Invalid Date – Present". With no dates at all the range goes; with an
 * end date only, that date stays. Found by rendering every resume viewed
 * in 30 days in its own theme (2026-11-25).
 */
export const withoutInvalidDates = (html: string) =>
  html
    .replace(/<time datetime="">Invalid Date<\/time>\s*–\s*Present/g, '')
    .replace(/<time datetime="">Invalid Date<\/time>\s*–\s*/g, '')
    .replace(/<time datetime="">Invalid Date<\/time>/g, '')
    .replace(MISSING_DATE_LINE, '')
    .replace(ELEGANT_UNDATED, '')
    .replace(ELEGANT_NO_START, '<small>$1</small>')
    .replace(ELEGANT_NO_END, '<small>$1</small>')
    .replace(SPAN_UNDATED, '')
    .replace(SPAN_NO_START, '<span class="endDate">$1</span>')
    .replace(SPAN_NO_END, '')
    // elegant again: a volunteer entry without a position.
    .replace(/<strong>undefined, <\/strong>/g, '');
