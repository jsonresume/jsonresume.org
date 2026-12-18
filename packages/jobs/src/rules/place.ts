import { countryCodeOf } from '../regions';

/**
 * Where a post's office is, from a header segment ("Durham, NC", "Berlin,
 * Germany", "NYC Onsite"): US states by their codes, the cities posts name
 * most often, and countries by name or code. No guesses past that.
 */
export interface Place {
  city: string | null;
  region: string | null;
  countryCode: string;
}

const US_STATES = new Set(
  'AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC'.split(
    ' '
  )
);

/** Lower-case name as posts write it → [city as shown, country, region]. */
const CITIES: ReadonlyMap<string, readonly [string, string, string?]> = new Map(
  (
    [
      [
        'sf|san francisco|sf bay area|bay area|san francisco bay area|san francisco bay|sf bay',
        'San Francisco',
        'US',
        'CA',
      ],
      ['nyc|new york|new york city|manhattan|brooklyn', 'New York', 'US', 'NY'],
      ['seattle', 'Seattle', 'US', 'WA'],
      ['boston', 'Boston', 'US', 'MA'],
      ['austin', 'Austin', 'US', 'TX'],
      ['los angeles|la', 'Los Angeles', 'US', 'CA'],
      ['chicago', 'Chicago', 'US', 'IL'],
      ['denver', 'Denver', 'US', 'CO'],
      ['washington dc|washington, dc|dc', 'Washington', 'US', 'DC'],
      ['atlanta', 'Atlanta', 'US', 'GA'],
      ['miami', 'Miami', 'US', 'FL'],
      ['palo alto', 'Palo Alto', 'US', 'CA'],
      ['mountain view', 'Mountain View', 'US', 'CA'],
      ['menlo park', 'Menlo Park', 'US', 'CA'],
      ['san mateo', 'San Mateo', 'US', 'CA'],
      ['san jose', 'San Jose', 'US', 'CA'],
      ['oakland', 'Oakland', 'US', 'CA'],
      ['berkeley', 'Berkeley', 'US', 'CA'],
      ['redwood city', 'Redwood City', 'US', 'CA'],
      ['san diego', 'San Diego', 'US', 'CA'],
      ['philadelphia', 'Philadelphia', 'US', 'PA'],
      ['pittsburgh', 'Pittsburgh', 'US', 'PA'],
      ['toronto', 'Toronto', 'CA', 'ON'],
      ['vancouver', 'Vancouver', 'CA', 'BC'],
      ['montreal|montréal', 'Montreal', 'CA', 'QC'],
      ['waterloo', 'Waterloo', 'CA', 'ON'],
      ['london', 'London', 'GB'],
      ['manchester', 'Manchester', 'GB'],
      ['edinburgh', 'Edinburgh', 'GB'],
      ['dublin', 'Dublin', 'IE'],
      ['berlin', 'Berlin', 'DE'],
      ['munich|münchen', 'Munich', 'DE'],
      ['hamburg', 'Hamburg', 'DE'],
      ['amsterdam', 'Amsterdam', 'NL'],
      ['paris', 'Paris', 'FR'],
      ['zurich|zürich', 'Zurich', 'CH'],
      ['geneva', 'Geneva', 'CH'],
      ['stockholm', 'Stockholm', 'SE'],
      ['copenhagen', 'Copenhagen', 'DK'],
      ['oslo', 'Oslo', 'NO'],
      ['helsinki', 'Helsinki', 'FI'],
      ['barcelona', 'Barcelona', 'ES'],
      ['madrid', 'Madrid', 'ES'],
      ['lisbon', 'Lisbon', 'PT'],
      ['warsaw', 'Warsaw', 'PL'],
      ['krakow|kraków', 'Krakow', 'PL'],
      ['prague', 'Prague', 'CZ'],
      ['vienna', 'Vienna', 'AT'],
      ['brussels', 'Brussels', 'BE'],
      ['tallinn', 'Tallinn', 'EE'],
      ['tel aviv', 'Tel Aviv', 'IL'],
      ['bangalore|bengaluru', 'Bengaluru', 'IN'],
      ['hyderabad', 'Hyderabad', 'IN'],
      ['pune', 'Pune', 'IN'],
      ['mumbai', 'Mumbai', 'IN'],
      ['singapore', 'Singapore', 'SG'],
      ['tokyo', 'Tokyo', 'JP'],
      ['sydney', 'Sydney', 'AU'],
      ['melbourne', 'Melbourne', 'AU'],
      ['são paulo|sao paulo', 'São Paulo', 'BR'],
      ['mexico city', 'Mexico City', 'MX'],
      ['buenos aires', 'Buenos Aires', 'AR'],
      ['dubai', 'Dubai', 'AE'],
      ['hong kong', 'Hong Kong', 'HK'],
      ['seoul', 'Seoul', 'KR'],
      ['taipei', 'Taipei', 'TW'],
    ] as const
  ).flatMap(([names, city, country, region]) =>
    names
      .split('|')
      .map((name) => [name, [city, country, region] as const] as const)
  )
);

/** Words around a place that say how it is worked, not where. */
const NOT_PLACE =
  /\b(remote|onsite|on-site|on site|in[- ]office|in[- ]person|hybrid|only|preferred|days?|metro area|area|greater|based in|located in|headquartered in|offices? in|\d+)\b|%/gi;

const parts = (segment: string) =>
  segment
    .replace(NOT_PLACE, ' ')
    // "on-site in Bremen", but "IN" is India.
    .replace(/\b(?:in|In)\b/g, ' ')
    // "SF or NYC", "Amsterdam OR London", but "Beaverton, OR" is Oregon.
    .split(
      /,|\/|;|:|[()]|\b[Aa](?:nd|ND)\b|\b[Oo]r\b|(?<!,)\s+OR\s+(?=\S)|\s-\s|\s–\s|\s&\s/
    )
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

/** Two-letter codes posts write for a country; others are too often words ("AI", "ML"). */
const CODES = new Set(
  'US UK GB DE FR NL ES IT IE PT PL SE CH AU NZ IN SG JP BR MX IL AE'.split(' ')
);

const country = (piece: string) =>
  piece.length === 2
    ? CODES.has(piece)
      ? countryCodeOf(piece)
      : undefined
    : countryCodeOf(piece);

const nowhere = (code: string | undefined): Place | undefined =>
  code ? { city: null, region: null, countryCode: code } : undefined;

const cityOf = (name: string): Place | undefined => {
  const city = CITIES.get(name.toLowerCase());
  if (!city) return undefined;
  const [shown, countryCode, region] = city;
  return { city: shown, region: region ?? null, countryCode };
};

/** "Durham, NC", "London UK", "Germany"; without `guess`, listed cities and countries only. */
const placeOf = (piece: string, next: string, guess = true) => {
  const city = cityOf(piece);
  if (city) return city;
  // Roles: "Flash Firmware (US only)" is no city.
  if (!guess) return nowhere(country(piece));
  if (US_STATES.has(next) && /^[A-Z][\w .'-]+$/.test(piece))
    return { city: piece, region: next, countryCode: 'US' };
  const words = piece.split(' ');
  const last = words.at(-1) ?? '';
  const rest = words.slice(0, -1).join(' ');
  if (rest && US_STATES.has(last) && /^[A-Z]/.test(rest))
    return { city: rest, region: last, countryCode: 'US' };
  const restCity = rest ? cityOf(rest) : undefined;
  if (restCity && country(last) === restCity.countryCode) return restCity;
  const code = country(piece);
  if (code) return nowhere(code);
  // "Utrecht, Netherlands": a name the list lacks, then its country, unless
  // it is how the job is worked ("Fully Remote, US", "Contract, UK").
  const nextCode = country(next);
  return nextCode &&
    /^[A-Z][a-zà-ÿ]+( [A-Z][a-zà-ÿ]+)?$/.test(piece) &&
    !NOT_CITY.test(piece)
    ? { city: piece, region: null, countryCode: nextCode }
    : undefined;
};

const NOT_CITY =
  /\b(?:fully|mostly|partly|friendly|first|flexible|distributed|global|worldwide|anywhere|international|contract|contractor|freelance|permanent|temporary|part|full|time|intern|internship|relocation|visa|sponsorship|sponsor|office|offices|team|work|based|location|locations|hq|headquarters|equity|salary|benefits|async|europe|americas|emea|apac|latam)\b/i;

/** A city as the list shows it ("NYC" → "New York"), else as written. */
export const cityName = (name: string) => cityOf(name)?.city ?? name;

/** Every place a segment names, in order; `guess` as placeOf. */
export const placesIn = (segment: string, guess = true): Place[] => {
  const pieces = parts(segment);
  return pieces.flatMap((piece, i) => {
    // "Chicago, IL": the state was read with its city, not as Israel.
    const before = pieces[i - 1];
    if (
      before &&
      US_STATES.has(piece) &&
      placeOf(before, piece)?.region === piece
    )
      return [];
    const place = placeOf(piece, pieces[i + 1] ?? '', guess);
    return place ? [place] : [];
  });
};

/** The first place a segment names, or none. */
export const placeIn = (segment: string): Place | undefined => {
  const found = placesIn(segment);
  // "On-site US, San Francisco": the city says more than the country.
  return found.find((p) => p.city !== null) ?? found[0];
};
