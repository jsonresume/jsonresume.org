import { THEME_USAGE_SOURCE } from '@jsonresume/theme-metadata';
import * as s from './gallery.css';

const updated = new Intl.DateTimeFormat('en-AU', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
}).format(new Date(THEME_USAGE_SOURCE.asOf));
const resumes = `${THEME_USAGE_SOURCE.population.toLocaleString(
  'en'
)} public resumes`;

/**
 * What the chosen order means, one sentence for it alone: all of it at
 * once was four lines between the filters and the first themes, and a
 * third of desktop visitors left having scrolled under 300px.
 */
export function UsageNote({ sort }: { sort: string | null }) {
  const text =
    sort === 'usage'
      ? `Most used ranks the themes stored across ${resumes}, unchanged defaults included. Updated ${updated}.`
      : sort === 'chosen'
      ? `Most explicitly chosen ranks the themes picked across ${resumes}, leaving out unchanged defaults. Updated ${updated}.`
      : sort === 'name'
      ? undefined
      : 'Recommended themes come first: each passes the ATS check and prints on A4 and Letter without clipping.';
  return text ? <p className={s.usageNote}>{text}</p> : null;
}
