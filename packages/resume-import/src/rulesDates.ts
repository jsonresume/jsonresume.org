import { ENGLISH_LIKE, isoDate } from './dates';

/** English months, and other languages' (dates.ts reads them). */
const MONTH =
  '(?:(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*|(?<![a-zà-ÿ])(?:septiembre|setiembre|settembre|diciembre|noviembre|fevereiro|septembre|februari|febbraio|dezembro|dicembre|setembro|novembre|dezember|décembre|augustus|janeiro|février|janvier|octubre|januari|februar|oktober|febrero|outubro|fevrier|ottobre|juillet|gennaio|octobre|jänner|agosto|luglio|januar|giugno|aprile|maggio|junio|avril|abril|março|julho|maart|enero|julio|marzo|junho|mayo|août|fevr|juin|juli|märz|févr|juil|juni|maio|mars|aout|janv|mai|mär|dic|gen|okt|mrz|out|jän|mrt|ott|giu|ene|lug|fev|mag|set|avr|mei|ago|dez|déc|abr)(?![a-zà-ÿ]))\\.?';
const WHEN = `(${MONTH},?\\s+(?:de\\s+)?)?(\\d{1,2}[/.]){0,2}(1[89]|20)\\d{2}(-\\d{2}|\\s*[年년]\\s*\\d{1,2}\\s*[月월])?`;
/**
 * Still there: "Present", "Ongoing", "Till Date" (common in India), and in
 * other languages: "Actualidad", "Atualidade", "Presente", "heute",
 * "aujourd'hui", "oggi", "heden", "現在", "현재".
 */
const OPEN =
  'present|current|now|today|ongoing|(?:till|until|to)\\s+(?:date|now)|date\\b|actualidad|atualidade|presente|hoy|hoje|aujourd.?hui|pr[eé]sent|en cours|heute|jetzt|oggi|in corso|heden|現在|至今|현재';
/** "Jan 2020 – Present", "2019 - 2021", "03/2018 to 06/2020". */
const RANGE = new RegExp(`(${WHEN})\\s*(–|—|-|to)\\s*(${WHEN}|${OPEN})`, 'i');
/** LinkedIn's length after the dates: "· 4 yrs 11 mos", "· 1 yr". */
const LENGTH = /^[·•]?\s*(\d+\s*(yrs?|mos?|years?|months?)\s*)+$/i;

/**
 * A date range in a line, with the text before it and after it (themes
 * print "Engineer Feb 2022 – Present", sometimes run into the company:
 * "…Jan 2022Banco Meridia").
 */
export const dates = (line: string) => {
  const m = RANGE.exec(line);
  if (!m) return undefined;
  // Groups: 1 the start (2-6 inside it), 7 the dash, 8 the end.
  const [full = '', end = ''] = [m[1], m[8]];
  // "Set 2019 – 2020": a word, not September; the range starts at the year.
  const month = m[2] ?? '';
  const word = month.trim().replace(/[.,]$/, '');
  const lead =
    ENGLISH_LIKE.test(word) && /^\p{Lu}/u.test(word) ? month.length : 0;
  const start = full.slice(lead);
  // A word, not the start of one: "2019 – Presentation Lead", "– Nowak".
  const rest = line.charAt(m.index + m[0].length);
  if (/^[a-z]/i.test(end) && /[a-z]/.test(rest)) return undefined;
  return {
    before: line
      .slice(0, m.index + lead)
      .replace(/[\s(|,•·/–—-]+$/, '')
      .trim(),
    after: line
      .slice(m.index + m[0].length)
      .replace(/^[\s)|,·–—-]+/, '')
      .replace(LENGTH, '')
      .trim(),
    startDate: isoDate(start),
    endDate: new RegExp(`^(${OPEN})$`, 'i').test(end)
      ? undefined
      : isoDate(end),
  };
};

/** A single year closing a line: "Until 2019", "2019", "2019BSc …". */
export const year = (line: string) => {
  const m = /\s*(until\s+|to\s+|class of\s+)?((1[89]|20)\d{2})(?!\d)/i.exec(
    line
  );
  return m
    ? {
        before: line
          .slice(0, m.index)
          .replace(/[\s(|,–—-]+$/, '')
          .trim(),
        after: line
          .slice(m.index + m[0].length)
          .replace(/^[\s)|,·–—-]+/, '')
          .trim(),
        endDate: isoDate(m[2] ?? ''),
      }
    : undefined;
};

/** A month and year: "Feb 2021", "February, 2021", "02/2021", "2021-02". */
const MONTH_YEAR = `(?:${MONTH},?\\s+(?:1[89]|20)\\d{2}|\\d{1,2}/(?:1[89]|20)\\d{2}|(?:1[89]|20)\\d{2}-\\d{2})`;
const LEADING = new RegExp(`^(?<when>${MONTH_YEAR})(?:\\s+(?<rest>.*))?$`, 'i');
const TRAILING = new RegExp(`^(?<rest>.*?)\\s+(?<when>${MONTH_YEAR})$`, 'i');

/** Words of a title or company: each capitalised, small words aside. */
const HEADED =
  /^[\p{Lu}\d][^\s]*(\s+([\p{Lu}\d&|–—-][^\s]*|of|and|the|for|de|y|et|und))*$/u;

/**
 * A job still held, printed with its start only: "Feb 2021" on its own,
 * "Senior Engineer Feb 2021" or "Feb 2021 Senior Engineer", as many
 * themes print a range with no end. A short line, not a sentence.
 */
export const since = (line: string) => {
  if (line.split(' ').length > 8 || /[.;!?]$/.test(line)) return undefined;
  const lead = LEADING.exec(line)?.groups;
  const trail = lead ? undefined : TRAILING.exec(line)?.groups;
  const found = lead ?? trail;
  const startDate = found?.['when'] ? isoDate(found['when']) : undefined;
  if (!startDate) return undefined;
  const rest = found?.['rest'] ?? '';
  // "Senior Engineer Feb 2021", not "Grew revenue in Mar 2020".
  if (rest !== '' && !HEADED.test(rest.replace(/[\s(|,•·/–—-]+$/, '')))
    return undefined;
  return {
    before: lead ? '' : rest.replace(/[\s(|,•·/–—-]+$/, '').trim(),
    after: lead ? rest.replace(/^[\s)|,·–—-]+/, '').trim() : '',
    startDate,
    endDate: undefined,
  };
};

export const tidy = <T extends Record<string, unknown>>(o: T) =>
  Object.fromEntries(
    Object.entries(o).filter(
      ([, v]) =>
        v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0)
    )
  );

/** A line that is only the end of a range: "2021", "Jan 2021", "Present". */
const END = new RegExp(`^(${WHEN}|${OPEN})\\.?$`, 'i');

/**
 * Lines with a date range wrapped onto the next ("Account Executive Mar
 * 2018 – Jan" / "2021", "Engineer Feb 2021 –" / "Present") joined back:
 * only when the line has no range and the joined one does.
 */
export const unwrapped = (lines: ReadonlyArray<string>) =>
  lines.reduce<string[]>((out, line) => {
    const last = out[out.length - 1];
    const joined = `${last ?? ''} ${line}`;
    const wrapped =
      last !== undefined &&
      END.test(line) &&
      /[–—-]\s*(\p{L}+\.?)?$/u.test(last) &&
      dates(last) === undefined &&
      dates(joined) !== undefined;
    return wrapped ? [...out.slice(0, -1), joined] : [...out, line];
  }, []);

/** Whole month names and their short forms, English (no "Jane"). */
const MONTH_WORD =
  /^(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sept?(ember)?|oct(ober)?|nov(ember)?|dec(ember)?)$/i;

/**
 * A date the PDF letter-spaced: "F E B 2 0 2 1", "FE B 2 0 2 1" read as
 * "FEB 2021" when the letters spell a month, and "– P R E S E N T" as
 * "– PRESENT".
 */
export const unspaced = (line: string) =>
  line
    .replace(
      /(?<![\p{L}\d])((?:\p{L}{1,3} ){1,8}\p{L}{1,3}) ((?:\d ){3}\d)(?![\p{L}\d])/gu,
      (all, letters: string, digits: string) => {
        const month = letters.replace(/ /g, '');
        return MONTH_WORD.test(month)
          ? `${month} ${digits.replace(/ /g, '')}`
          : all;
      }
    )
    .replace(
      /([–—-]\s*)((?:\p{L} ){2,}\p{L})(?!\p{L})/gu,
      (all, dash: string, word: string) => {
        const joined = word.replace(/ /g, '');
        return /^(present|current|now|today)$/i.test(joined)
          ? `${dash}${joined}`
          : all;
      }
    );
