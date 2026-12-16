/**
 * Remote regions as job posts write them ("US", "Europe", "LATAM",
 * "Worldwide") as ISO country codes. No dependencies: the trends and job
 * pages both read it.
 */

const EU =
  'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE';
const EUROPE = `${EU} GB CH NO IS UA RS BA AL MK ME MD XK LI AD MC SM GE AM`;
const MIDDLE_EAST = 'AE SA IL QA KW BH OM JO LB TR IQ';
const AFRICA = 'NG KE ZA EG MA GH ET TN UG TZ RW SN CM DZ ZW ZM CI MU NA BW';
const SOUTH_AMERICA = 'AR BO BR CL CO EC GY PY PE SR UY VE';
const LATAM = `${SOUTH_AMERICA} MX GT BZ HN SV NI CR PA CU DO PR JM TT`;
const NORTH_AMERICA = 'US CA MX';
const APAC = 'AU NZ JP KR CN HK TW SG MY TH VN PH ID IN PK BD LK NP';

/** Regions as posts name them (lower case), to the countries in them. */
export const REGIONS: ReadonlyMap<string, ReadonlyArray<string>> = new Map(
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
  ).map(([name, codes]) => [name, codes.split(' ')])
);

/** Regions that mean anywhere. */
export const EVERYWHERE: ReadonlySet<string> = new Set([
  'worldwide',
  'global',
  'anywhere',
  'international',
]);

const ALIASES: Readonly<Record<string, string>> = {
  uk: 'GB',
  usa: 'US',
  'u.s.': 'US',
  'u.s': 'US',
  'u.s.a.': 'US',
  aus: 'AU',
  'united states of america': 'US',
  'great britain': 'GB',
};

/** Codes the runtime still names but that aren't countries now. */
const RETIRED = new Set(
  'AN BU CS DD EU EZ FX NT QO SU TP UK UN XA XB YD YU ZR ZZ'.split(' ')
);

const display = new Intl.DisplayNames(['en'], { type: 'region' });
/** Every country's English name (lower case) → its code. */
const NAMES = (() => {
  const names = new Map<string, string>();
  for (let a = 65; a <= 90; a++)
    for (let b = 65; b <= 90; b++) {
      const code = String.fromCharCode(a, b);
      try {
        const name = display.of(code);
        if (name && name !== code && !RETIRED.has(code))
          names.set(name.toLowerCase(), code);
      } catch {
        // Not a region code.
      }
    }
  return names;
})();
const CODES = new Set(NAMES.values());

/** A country code from a code ("CA" is Canada here), alias or name. */
export const countryCodeOf = (token: string): string | undefined => {
  const text = token.trim();
  const lower = text.toLowerCase();
  if (ALIASES[lower]) return ALIASES[lower];
  if (CODES.has(text)) return text;
  return NAMES.get(lower);
};

/**
 * The countries a remote post limited to these regions is open to, each
 * once: "everywhere" when one of them means anywhere. Regions it can't
 * place (time zones, cities) add none.
 */
export function regionCountries(
  regions: ReadonlyArray<string>
): ReadonlyArray<string> | 'everywhere' {
  const codes = new Set<string>();
  for (const region of regions) {
    const lower = region.trim().toLowerCase();
    if (EVERYWHERE.has(lower)) return 'everywhere';
    const inRegion = REGIONS.get(lower);
    if (inRegion) for (const code of inRegion) codes.add(code);
    else {
      const code = countryCodeOf(region);
      if (code) codes.add(code);
    }
  }
  return [...codes];
}
