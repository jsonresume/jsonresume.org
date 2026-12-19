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

/** "Remote", "Hybrid": a place for the job, not a company. */
const NOWHERE = /^(remote|hybrid|worldwide)$/i;

/** "Berlin", "New York", "St. Louis": a capitalised place of a few words. */
const CITY = /^\p{Lu}[\p{L}.'-]*( \p{Lu}[\p{L}.'-]*){0,2}$/u;

/** "TX", "Texas", "New York": a US state, by its code or its name. */
const US_STATE =
  /^([A-Z]{2}|Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming)$/;

/** "Co.", "LLP", "BV", "Pty": the company's own, not a city. */
const LEGAL =
  /^(inc|ltd|llc|llp|lp|plc|co|corp|gmbh|ag|sa|sas|sarl|srl|spa|bv|nv|ab|as|oy|pty|pvt|pte|kk|limited|incorporated)\.?$/i;

/**
 * The company and its place, split at the commas, when the name ends in a
 * country or "Remote". `company` says which parts may not be a city
 * ("Inc.", "Ltd").
 */
export const trailingPlace = (
  name: string,
  company: RegExp
): { name: string | undefined; location: string } | undefined => {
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
  const state = us && start > 1 && US_STATE.test(at(start - 1));
  if (state) start -= 1;
  const city = at(start - 1);
  if (start > 1 && CITY.test(city) && !company.test(city) && !LEGAL.test(city))
    start -= 1;
  // "Austin, TX, USA" alone is all place: no company to name.
  // ("Acme, New York, USA" keeps Acme: a state's name can be a city's.)
  const code = /^[A-Z]{2}$/.test(at(1));
  if (state && code && start === 1 && CITY.test(at(0)) && !LEGAL.test(at(0)))
    return { name: undefined, location: parts.join(', ') };
  const head = parts.slice(0, start).join(', ');
  if (!/\p{L}/u.test(head)) return undefined;
  return { name: head, location: parts.slice(start).join(', ') };
};
