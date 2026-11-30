/**
 * A dated line with no date: elegant writes "Published on: undefined" for
 * a publication without a releaseDate, and "Issued on:" or "Awarded on:"
 * with nothing after it for a certificate or award without one.
 */
const MISSING_DATE_LINE =
  /<p class="text-muted"><small>(?:Published|Issued|Awarded) on: (?:undefined)?\s*<\/small><\/p>/g;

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
    // elegant again: a volunteer entry without a position.
    .replace(/<strong>undefined, <\/strong>/g, '');
