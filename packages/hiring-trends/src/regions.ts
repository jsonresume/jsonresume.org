import { countryOf } from './seekers/countries';

const EU =
  'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE';
const EUROPE = `${EU} GB CH NO IS UA RS BA AL MK ME MD XK LI AD MC SM GE AM`;
const MIDDLE_EAST = 'AE SA IL QA KW BH OM JO LB TR IQ';
const AFRICA = 'NG KE ZA EG MA GH ET TN UG TZ RW SN CM DZ ZW ZM CI MU NA BW';
const SOUTH_AMERICA = 'AR BO BR CL CO EC GY PY PE SR UY VE';
const LATAM = `${SOUTH_AMERICA} MX GT BZ HN SV NI CR PA CU DO PR JM TT`;
const NORTH_AMERICA = 'US CA MX';
const APAC = 'AU NZ JP KR CN HK TW SG MY TH VN PH ID IN PK BD LK NP';

const set = (codes: string) => new Set(codes.split(' '));

/** Regions as posts name them, to the countries in them. */
const REGIONS: ReadonlyMap<string, ReadonlySet<string>> = new Map(
  (
    [
      ['eu', EU],
      ['europe', EUROPE],
      ['emea', `${EUROPE} ${MIDDLE_EAST} ${AFRICA}`],
      ['north america', NORTH_AMERICA],
      ['latam', LATAM],
      ['latin america', LATAM],
      ['south america', SOUTH_AMERICA],
      ['americas', `${NORTH_AMERICA} ${LATAM}`],
      ['amer', `${NORTH_AMERICA} ${LATAM}`],
      ['apac', APAC],
      ['asia pacific', APAC],
      ['asia', APAC],
      ['africa', AFRICA],
      ['middle east', MIDDLE_EAST],
    ] as const
  ).map(([name, codes]) => [name, set(codes)])
);

const EVERYWHERE = new Set([
  'worldwide',
  'global',
  'anywhere',
  'international',
]);

const display = new Intl.DisplayNames(['en'], { type: 'region' });
/** "CA" in a list of regions is Canada; "UK" is GB. */
const isoCode = (token: string) => {
  if (token === 'UK') return 'GB';
  if (!/^[A-Z]{2}$/.test(token)) return null;
  try {
    return display.of(token) !== token ? token : null;
  } catch {
    return null;
  }
};

/**
 * Whether a remote post limited to these regions ("US", "Europe", "LATAM",
 * "Worldwide") is open to someone in the country with this ISO code.
 * Regions it can't place (time zones, cities) open it to no one.
 */
export function openIn(regions: ReadonlyArray<string>, code: string): boolean {
  return regions.some((region) => {
    const token = region.trim();
    const lower = token.toLowerCase();
    if (EVERYWHERE.has(lower)) return true;
    if (lower === 'non-us') return code !== 'US';
    const countries = REGIONS.get(lower);
    if (countries) return countries.has(code);
    return (isoCode(token) ?? countryOf(token)) === code;
  });
}
