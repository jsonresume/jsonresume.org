import { Predicate } from 'effect';
import type { Posting } from './posting';
import { countryCodeOf, EVERYWHERE, REGIONS } from './regions';

/**
 * Whether someone living in a country can take a job: "no" only when the
 * post rules them out (remote fenced to regions that leave them out, or an
 * office in another country); "unclear" when it can't be told.
 */
export type Eligibility = 'yes' | 'no' | 'unclear';

const EU = new Set(REGIONS.get('eu') ?? []);
const ANYWHERE = '*';

/**
 * Region names only matching reads, as the regions table names them or as
 * countries. The table itself (./regions) is shared with the board, the
 * trends and Google's job postings, so they all read "Europe" alike.
 */
const ALIASES: Record<string, string> = {
  apj: 'apac',
  'asia-pacific': 'apac',
  namer: 'north america',
  na: 'north america',
  'western europe': 'europe',
};
const OWN: Record<string, string> = { anz: 'AU NZ', oceania: 'AU NZ' };
// European time zones ("CET ±2h", "GMT-2 to GMT+2", "UTC+1 to UTC+2").
const EUROPE_TIME = /^(cet|cest|eet|eest|wet|west|bst|gmt|utc)\b/i;
const EUROPE_AND_AFRICA = [
  ...(REGIONS.get('europe') ?? []),
  ...(REGIONS.get('africa') ?? []),
];
// US states, US time zones and cities, as fenced US remote is written.
const US_LIKE =
  /^(us\b|u\.s\.|sf\b|nyc\b|bay area|silicon valley|pst\b|est\b|cst\b|mst\b|pacific time|eastern time|central time|alabama|alaska|arizona|california|colorado|florida|georgia|illinois|massachusetts|michigan|minnesota|mississippi|missouri|new york|north carolina|ohio|oklahoma|oregon|pennsylvania|tennessee|texas|utah|virginia|washington)/i;

/** The countries a region label covers; undefined when it can't be read. */
export const regionCountries = (
  label: string
): ReadonlySet<string> | undefined => {
  const name = label
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .trim();
  if (EVERYWHERE.has(name) || name === 'remote' || name === 'non-us')
    return new Set([ANYWHERE]);
  const region = REGIONS.get(ALIASES[name] ?? name);
  if (region) return new Set(region);
  const own = OWN[name];
  if (own) return new Set(own.split(' '));
  // US states before countries: "Georgia" in a US post is the state.
  if (US_LIKE.test(name)) return new Set(['US']);
  const code = countryCodeOf(name);
  if (code) return new Set([code]);
  if (/^[a-z]{2}$/.test(name)) return new Set([name.toUpperCase()]);
  if (EUROPE_TIME.test(name)) return new Set(EUROPE_AND_AFRICA);
  return undefined;
};

const covers = (countries: ReadonlySet<string>, country: string) =>
  countries.has(ANYWHERE) ||
  countries.has(country) ||
  (countries.has('EU') && EU.has(country));

/** Whether any of the regions covers the country, as far as they can be read. */
const regionsAllow = (
  regions: ReadonlyArray<string>,
  country: string
): Eligibility => {
  const read = regions.map(regionCountries);
  if (read.some((r) => r !== undefined && covers(r, country))) return 'yes';
  // A time zone or a list we can't read might still include them.
  return read.every((r) => r !== undefined) ? 'no' : 'unclear';
};

/** What eligibility reads from a post or a board's job. */
export type Placed = Pick<Posting, 'remote' | 'remoteRegions'> & {
  countryCode?: string | null | undefined;
};

/** Whether someone in `country` (ISO alpha-2) can take the job. */
export const eligibility = (
  posting: Placed,
  country: string | undefined
): Eligibility => {
  if (!country) return 'unclear';
  const regions = posting.remoteRegions;
  switch (posting.remote) {
    case 'remote_global':
      return 'yes';
    case 'remote_region':
      return regions.length > 0 ? regionsAllow(regions, country) : 'unclear';
    case 'onsite':
    case 'hybrid':
      if (posting.countryCode) {
        return posting.countryCode.toUpperCase() === country ? 'yes' : 'no';
      }
      return regions.length > 0 ? regionsAllow(regions, country) : 'unclear';
    default:
      return 'unclear';
  }
};

/** The resume's country (basics.location.countryCode), upper-case. */
export const resumeCountry = (resume: unknown): string | undefined => {
  const at = (o: unknown, key: string): unknown =>
    Predicate.isObject(o) ? (o as Record<string, unknown>)[key] : undefined;
  const code = at(at(at(resume, 'basics'), 'location'), 'countryCode');
  return Predicate.isString(code) && /^[a-z]{2}$/i.test(code.trim())
    ? code.trim().toUpperCase()
    : undefined;
};
