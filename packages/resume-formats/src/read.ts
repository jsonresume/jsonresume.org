import { stripInlineMarkdown } from '@jsonresume/utils';
import { Predicate } from 'effect';

export type Entry = Readonly<Record<string, unknown>>;

/** A field as text: strings and numbers, trimmed; anything else is absent. */
export const text = (value: unknown): string | undefined => {
  if (Predicate.isNumber(value)) return String(value);
  if (!Predicate.isString(value)) return undefined;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

/**
 * Prose a person wrote (a summary, a highlight), with its inline Markdown
 * (#600) removed: formats that can't show emphasis or links get the words.
 */
export const prose = (value: unknown): string | undefined => {
  const t = text(value);
  return t === undefined ? undefined : stripInlineMarkdown(t);
};

/** The prose items in a list field, e.g. highlights. */
export const proseList = (value: unknown): ReadonlyArray<string> =>
  texts(value).map(stripInlineMarkdown);

/** A career break (#589): a work entry with type "career-break". */
export const isCareerBreak = (entry: Entry) =>
  text(entry['type'])?.toLowerCase() === 'career-break';

/**
 * Who a job was for: `name`, or `company` as the schema called it before
 * 1.0, which a quarter of the jobs in public resumes still use.
 */
export const employer = (entry: Entry) =>
  text(entry['name']) ?? text(entry['company']);

/** A job's title, or "Career break" for a break written without one. */
export const workTitle = (entry: Entry) =>
  text(entry['position']) ??
  (isCareerBreak(entry) ? 'Career break' : undefined);

/** The objects in a list field, skipping anything else. */
export const entries = (value: unknown): ReadonlyArray<Entry> =>
  Array.isArray(value) ? value.filter(Predicate.isObject) : [];

/** The text items in a list field, e.g. highlights or keywords. */
export const texts = (value: unknown): ReadonlyArray<string> =>
  Array.isArray(value) ? value.flatMap((item) => text(item) ?? []) : [];

/** A location, structured ({ city, region, ... }) or already a string. */
export const place = (value: unknown): string | undefined => {
  if (!Predicate.isObject(value)) return text(value);
  const parts = [
    'address',
    'city',
    'region',
    'postalCode',
    'countryCode',
  ].flatMap((key) => text(value[key]) ?? []);
  return parts.length > 0 ? parts.join(', ') : undefined;
};

/** "2019-01 – 2021-06", "2019-01 – present", "until 2021-06", or absent. */
export const period = (entry: Entry): string | undefined => {
  const start = text(entry['startDate']);
  const end = text(entry['endDate']);
  if (start) return `${start} – ${end ?? 'present'}`;
  return end ? `until ${end}` : undefined;
};

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** "May 2021" from 2021-05 or 2021-05-01; "2021" from 2021. */
export const monthYear = (iso: string) => {
  const [year, month] = iso.split('-');
  const name = month ? MONTHS[Number(month) - 1] : undefined;
  return name ? `${name} ${year}` : year ?? iso;
};

/** A date field as people write it ("May 2021"), or absent. */
export const date = (value: unknown): string | undefined => {
  const iso = text(value);
  return iso === undefined ? undefined : monthYear(iso);
};

/** "May 2021 – present", "2019 – 2021", "until Jun 2021", or absent. */
export const span = (entry: Entry): string | undefined => {
  const start = date(entry['startDate']);
  const end = date(entry['endDate']);
  if (start) return `${start} – ${end ?? 'present'}`;
  return end ? `until ${end}` : undefined;
};
