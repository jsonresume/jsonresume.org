/**
 * Where a job was, when the company line ends with it: "Acme, USA",
 * "Acme, Berlin, Germany", "Acme, Austin, TX, USA", "Acme, Remote". A real
 * PDF read without the model (12-19) had five of its six companies written
 * "Company, USA", and kept the country in the company's name.
 */

/** Countries resumes name most, lower case, with their short forms. */
const COUNTRIES = new Set(
  (
    'usa|us|u.s|u.s.|u.s.a|u.s.a.|united states|united states of america|uk|u.k|u.k.|united kingdom|great britain|england|scotland|wales|ireland|' +
    'canada|mexico|brazil|argentina|chile|colombia|peru|' +
    'germany|france|spain|portugal|italy|netherlands|the netherlands|belgium|switzerland|austria|sweden|norway|denmark|finland|poland|czech republic|czechia|romania|hungary|greece|ukraine|estonia|lithuania|latvia|serbia|croatia|bulgaria|turkey|türkiye|' +
    'india|pakistan|bangladesh|sri lanka|nepal|china|hong kong|taiwan|japan|south korea|korea|singapore|malaysia|indonesia|philippines|vietnam|thailand|' +
    'uae|u.a.e.|united arab emirates|saudi arabia|qatar|israel|egypt|nigeria|kenya|ghana|south africa|morocco|' +
    'australia|new zealand'
  ).split('|')
);

/** "Germany", "UK", "Remote": a place on its own, never a name. */
export const isPlaceWord = (word: string) =>
  COUNTRIES.has(word.toLowerCase()) || NOWHERE.test(word) || REGION.test(word);

/** "Remote", "Hybrid": a place for the job, not a company. */
const NOWHERE = /^(remote|hybrid|worldwide)$/i;

/** "Berlin", "New York", "St. Louis": a capitalised place of a few words. */
const CITY = /^\p{Lu}[\p{L}.'-]*( \p{Lu}[\p{L}.'-]*){0,2}$/u;

/** "TX", "ON": a state or province code, before any country. */
const REGION = /^[A-Z]{2}$/;

/** "Texas", "New York": a US state by its name, before a US country. */
const US_STATE =
  /^(Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming)$/;

/**
 * "Co.", "LLP", "BV", "Pty": the company's own, not a city. Spelled as
 * the law writes them, so the towns "As" and "Spa" stay places.
 */
const LEGAL =
  /^(Inc|INC|Ltd|LTD|LLC|LLP|LP|PLC|Plc|Co|CO|Corp|CORP|GmbH|AG|SA|S\.A|SAS|SARL|SRL|SpA|S\.p\.A|BV|B\.V|NV|N\.V|AB|AS|A\/S|Oy|Pty|PTY|Pvt|PVT|Pte|PTE|KK|Limited|LIMITED|Incorporated)\.?$/;

/**
 * The company and its place, split at the commas, when the name ends in a
 * country or "Remote". `company` says which parts may not be a city
 * ("Inc.", "Ltd").
 */
export const trailingPlace = (
  name: string,
  company: RegExp
): { name: string; location: string } | undefined => {
  const parts = name.split(',').map((p) => p.trim());
  const last = parts.at(-1) ?? '';
  if (
    parts.length < 2 ||
    !(COUNTRIES.has(last.toLowerCase()) || NOWHERE.test(last))
  )
    return undefined;
  // Up to a state and a city before the country: "Austin, TX, USA".
  let start = parts.length - 1;
  const at = (i: number) => parts[i] ?? '';
  const us = /^(usa?|u\.s\.?(a\.?)?|united states( of america)?)$/i.test(last);
  const region = at(start - 1);
  // Before a US country "CO" is Colorado and "NV" Nevada, not a company's.
  const state =
    start > 1 &&
    (us
      ? REGION.test(region) || US_STATE.test(region)
      : REGION.test(region) && !LEGAL.test(region));
  if (state) start -= 1;
  const city = at(start - 1);
  if (start > 1 && CITY.test(city) && !company.test(city) && !LEGAL.test(city))
    start -= 1;
  const head = parts.slice(0, start).join(', ');
  if (!/\p{L}/u.test(head)) return undefined;
  return { name: head, location: parts.slice(start).join(', ') };
};

/** "Austin, TX", "Remote", "Germany", "Berlin, Germany": a place by itself. */
export const isPlace = (text: string) => {
  if (NOWHERE.test(text) || COUNTRIES.has(text.toLowerCase())) return true;
  const [city = '', where = '', ...rest] = text.split(',').map((p) => p.trim());
  return (
    rest.length === 0 &&
    CITY.test(city) &&
    (REGION.test(where) ||
      US_STATE.test(where) ||
      COUNTRIES.has(where.toLowerCase()))
  );
};

/**
 * The company and where, however the line puts them: "Acme, Austin, TX",
 * "Acme, USA", or after a dash or bar ("Acme — Austin, TX", "Acme | Remote",
 * as Word templates do). Undefined when no place is there to take.
 */
export const splitPlace = (
  name: string,
  company: RegExp
): { name: string; location: string } | undefined => {
  const m = /^(.+?),\s*([^,]+),\s*([A-Z]{2})$/.exec(name);
  // Not "Acme, Inc., NY": "Inc." is the company's, not a city.
  if (m) {
    const [, head = '', city = '', region = ''] = m;
    return company.test(city)
      ? undefined
      : { name: head, location: `${city}, ${region}` };
  }
  const dashed = /^(.+?)\s+[—–|]\s+([^—–|]+)$/.exec(name);
  if (dashed?.[1] && dashed[2] && isPlace(dashed[2].trim()))
    return { name: dashed[1], location: dashed[2].trim() };
  return trailingPlace(name, company);
};
