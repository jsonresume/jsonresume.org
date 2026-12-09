import { Predicate } from 'effect';

/* Reading Reactive Resume's free text: its dates ("Jun 2020 - Present",
   "03/2019 – 05/2021", { start, end }) and its rich-text HTML. */

const MONTHS: Record<string, number> = {};
// Month names in the languages these exports came in, short and long.
const NAMES = [
  'jan january enero januar janvier janeiro gennaio styczeń stycznia januari',
  'feb february febrero februar février fevereiro febbraio luty lutego februari',
  'mar march marzo märz mars março marzec marca maart',
  'apr april abril avril aprile kwiecień kwietnia',
  'may mayo mai maio maggio maj maja mei',
  'jun june junio juni juin junho giugno czerwiec czerwca',
  'jul july julio juli juillet julho luglio lipiec lipca',
  'aug august agosto août sierpień sierpnia augustus',
  'sep sept september septiembre setiembre septembre setembro settembre wrzesień września',
  'oct october octubre oktober octobre outubro ottobre październik października',
  'nov november noviembre novembre novembro listopad listopada',
  'dec december diciembre dezember décembre dezembro dicembre grudzień grudnia',
].map((names) => names.split(' '));
NAMES.forEach((names, i) => names.forEach((n) => (MONTHS[n] = i + 1)));

const ONGOING =
  /^(present|presente|current|actual|actualidad|now|today|ongoing|heute|aujourd'hui|atual|attuale|obecnie|heden)$/i;

const two = (n: number) => String(n).padStart(2, '0');

/** One date as the schema writes it (2020-06, 2020), or undefined. */
export const isoDate = (value: string): string | undefined => {
  const text = value.trim().replace(/[.,]/g, ' ').replace(/\s+/g, ' ');
  const iso = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(text);
  if (iso)
    return iso[3] ? `${iso[1]}-${iso[2]}-${iso[3]}` : `${iso[1]}-${iso[2]}`;
  if (/^\d{4}$/.test(text)) return text;
  const monthYear = /^(\d{1,2})[/-](\d{4})$/.exec(text);
  if (monthYear && Number(monthYear[1]) <= 12)
    return `${monthYear[2]}-${two(Number(monthYear[1]))}`;
  // 03/04/2020 reads either way round; the year is certain.
  const dayMonthYear = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(text);
  if (dayMonthYear) {
    const [a, b] = [Number(dayMonthYear[1]), Number(dayMonthYear[2])];
    return a > 12 && b <= 12 ? `${dayMonthYear[3]}-${two(b)}` : dayMonthYear[3];
  }
  const named = /^(?:\d{1,2} )?([\p{L}]+)(?: de)? (\d{4})$/u.exec(text);
  const month = named?.[1] ? MONTHS[named[1].toLowerCase()] : undefined;
  return named && month ? `${named[2]}-${two(month)}` : undefined;
};

export interface Period {
  startDate?: string;
  endDate?: string;
}

const period = (start?: string, end?: string): Period => {
  const from = start ? isoDate(start) : undefined;
  const to = end && !ONGOING.test(end.trim()) ? isoDate(end) : undefined;
  return {
    ...(from ? { startDate: from } : {}),
    ...(to ? { endDate: to } : {}),
  };
};

/** A date or range as written ("Jun 2020 - Present", { start, end }). */
export const periodOf = (value: unknown): Period => {
  if (Predicate.isObject(value)) {
    const { start, end, raw } = value as Record<string, unknown>;
    if (Predicate.isString(start) || Predicate.isString(end))
      return period(
        Predicate.isString(start) ? start : undefined,
        Predicate.isString(end) ? end : undefined
      );
    return Predicate.isString(raw) ? periodOf(raw) : {};
  }
  if (!Predicate.isString(value)) return {};
  const text = value
    .trim()
    .replace(/^\((.*)\)$/, '$1')
    .replace(/^since /i, '');
  const years = /^(\d{4})\s*[-–—]\s*(\d{4})$/.exec(text);
  if (years) return period(years[1], years[2]);
  const [start, end] = text.split(/\s+[-–—]\s*|\s*[–—]\s*|\s+to\s+/i);
  return period(start, end);
};

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};
const decode = (text: string) =>
  text.replace(/&(#x?[\da-f]+|\w+);/gi, (all, code: string) =>
    code.startsWith('#')
      ? String.fromCodePoint(
          code[1]?.toLowerCase() === 'x'
            ? parseInt(code.slice(2), 16)
            : Number(code.slice(1))
        )
      : ENTITIES[code.toLowerCase()] ?? all
  );
const plain = (html: string) =>
  decode(html.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, ''))
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');

/** Rich text as the schema has it: paragraphs as text, list items apart. */
export const fromHtml = (value: unknown) => {
  const html = Predicate.isString(value) ? value : '';
  const items = [...html.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)]
    .map((m) => plain(m[1] ?? ''))
    .filter(Boolean);
  const rest = html
    .replace(/<(ul|ol)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/p>/gi, '\n');
  return { text: plain(rest), items };
};
