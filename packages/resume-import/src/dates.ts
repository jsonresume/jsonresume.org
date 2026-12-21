const MONTHS = [
  'jan',
  'feb',
  'mar',
  'apr',
  'may',
  'jun',
  'jul',
  'aug',
  'sep',
  'oct',
  'nov',
  'dec',
];

const ISO = /^[12]\d{3}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/;

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Months as Spanish, Portuguese, French, German, Italian and Dutch resumes
 * write them, whole words only and accents taken off ("févr" → "fevr"):
 * "Energy" or "Outreach" isn't January or October.
 */
const OTHER_MONTHS = new Map<string, number>([
  ['ene', 1],
  ['enero', 1],
  ['gen', 1],
  ['gennaio', 1],
  ['jan', 1],
  ['janeiro', 1],
  ['janner', 1],
  ['januar', 1],
  ['januari', 1],
  ['janv', 1],
  ['janvier', 1],
  ['febbraio', 2],
  ['febrero', 2],
  ['februar', 2],
  ['februari', 2],
  ['fev', 2],
  ['fevereiro', 2],
  ['fevr', 2],
  ['fevrier', 2],
  ['maart', 3],
  ['mar', 3],
  ['marco', 3],
  ['mars', 3],
  ['marz', 3],
  ['marzo', 3],
  ['mrt', 3],
  ['mrz', 3],
  ['abr', 4],
  ['abril', 4],
  ['aprile', 4],
  ['avr', 4],
  ['avril', 4],
  ['mag', 5],
  ['maggio', 5],
  ['mai', 5],
  ['maio', 5],
  ['mayo', 5],
  ['mei', 5],
  ['giu', 6],
  ['giugno', 6],
  ['juin', 6],
  ['junho', 6],
  ['juni', 6],
  ['junio', 6],
  ['juil', 7],
  ['juillet', 7],
  ['julho', 7],
  ['juli', 7],
  ['julio', 7],
  ['lug', 7],
  ['luglio', 7],
  ['ago', 8],
  ['agosto', 8],
  ['aout', 8],
  ['augustus', 8],
  ['septembre', 9],
  ['septiembre', 9],
  ['set', 9],
  ['setembro', 9],
  ['setiembre', 9],
  ['settembre', 9],
  ['octobre', 10],
  ['octubre', 10],
  ['okt', 10],
  ['oktober', 10],
  ['ott', 10],
  ['ottobre', 10],
  ['out', 10],
  ['outubro', 10],
  ['novembre', 11],
  ['noviembre', 11],
  ['dec', 12],
  ['decembre', 12],
  ['dez', 12],
  ['dezember', 12],
  ['dezembro', 12],
  ['dic', 12],
  ['dicembre', 12],
  ['diciembre', 12],
]);

const plain = (word: string) =>
  word.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * Months that are English words too ("Set", "Out", "Gen"): only as resumes
 * in those languages print them, lower case ("set 2018", "out. de 2019").
 * German capitalises its months ("Mai 2019"), so "Mai" is one.
 */
export const ENGLISH_LIKE = /^(set|out|gen)$/i;

const monthOf = (word: string) => {
  const w = plain(word).replace(/\.$/, '');
  if (ENGLISH_LIKE.test(w) && /^\p{Lu}/u.test(word)) return undefined;
  const other = OTHER_MONTHS.get(w);
  if (other !== undefined) return other;
  const index = MONTHS.indexOf(w.slice(0, 3));
  return index < 0 ? undefined : index + 1;
};

const validYear = (y: number) => y >= 1000 && y <= 2999;

/** Days in a month (1-12) of a year: 2020-02 has 29. */
const daysIn = (y: number, m: number) =>
  new Date(Date.UTC(y, m, 0)).getUTCDate();

/**
 * A date as JSON Resume writes it (2024-06-30, 2024-06 or 2024), from the
 * ways resumes and LinkedIn write them: "Jan 2020", "January 2020",
 * "01/2020", "2020/01", "15 Jan 2020", "15/03/2020", "2020". Undefined when it isn't one
 * ("Present", "Summer"), so the field is left out.
 */
export const isoDate = (raw: string): string | undefined => {
  // "fev. de 2021", "marzo de 2018": Portuguese and Spanish put "de" in.
  const text = raw
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/^(\p{L}+\.?) de (\d{4})$/iu, '$1 $2');
  // "2021年2月", "2021년 2월": Chinese, Japanese and Korean year and month.
  const east = /^(\d{4})\s*[年년]\s*(\d{1,2})\s*[月월]$/.exec(text);
  if (east) {
    const month = Number(east[2]);
    if (month >= 1 && month <= 12) return `${east[1]}-${pad(month)}`;
  }
  if (ISO.test(text)) {
    const [y = 0, m = 1, d] = text.split('-').map(Number);
    return d !== undefined && d > daysIn(y, m) ? undefined : text;
  }
  // 15 Jan 2020, Jan 15 2020, January 15, 2020
  const dayFirst = /^(\d{1,2}) ([a-z]+)\.?,? (\d{4})$/i.exec(text);
  const dayAfter = /^([a-z]+)\.? (\d{1,2}),? (\d{4})$/i.exec(text);
  const full = dayFirst
    ? { d: dayFirst[1], m: dayFirst[2], y: dayFirst[3] }
    : dayAfter
    ? { d: dayAfter[2], m: dayAfter[1], y: dayAfter[3] }
    : undefined;
  if (full) {
    const month = monthOf(full.m ?? '');
    const day = Number(full.d);
    const year = Number(full.y);
    if (month && validYear(year) && day >= 1 && day <= daysIn(year, month))
      return `${year}-${pad(month)}-${pad(day)}`;
  }
  const named = /^(\p{L}+)\.?,? (\d{4})$/iu.exec(text);
  if (named) {
    const month = monthOf(named[1] ?? '');
    const year = Number(named[2]);
    if (month && validYear(year)) return `${year}-${pad(month)}`;
  }
  // 15/03/2020 or 03/15/2020: the month when one number can't be a month,
  // else the year alone (Europe writes day first, the US month first).
  const dmy = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/.exec(text);
  if (dmy) {
    const [a, b, y] = [Number(dmy[1]), Number(dmy[2]), Number(dmy[3])];
    if (!validYear(y)) return undefined;
    const month = a > 12 && b <= 12 ? b : b > 12 && a <= 12 ? a : undefined;
    return month && month >= 1 ? `${y}-${pad(month)}` : `${y}`;
  }
  const numeric =
    /^(\d{1,2})[/.-](\d{4})$/.exec(text) ?? /^(\d{4})[/.](\d{1,2})$/.exec(text);
  if (numeric) {
    const [a = '', b = ''] = [numeric[1], numeric[2]];
    const [month, year] =
      a.length === 4 ? [Number(b), Number(a)] : [Number(a), Number(b)];
    if (month >= 1 && month <= 12 && validYear(year))
      return `${year}-${pad(month)}`;
  }
  return undefined;
};
