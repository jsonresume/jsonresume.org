/**
 * Pay as a post writes it ("$160K–$220K + equity", "£50k–£120k",
 * "$145,008–$172,452/year", "up to $100/hr"), and as annual US dollars,
 * approximately, as the model is asked to give it.
 */

/** US dollars per unit, December 2026, approximately. */
const RATES: Readonly<Record<string, number>> = {
  $: 1,
  usd: 1,
  '€': 1.08,
  eur: 1.08,
  '£': 1.27,
  gbp: 1.27,
  cad: 0.73,
  ca$: 0.73,
  c$: 0.73,
  aud: 0.66,
  a$: 0.66,
  chf: 1.13,
  sgd: 0.75,
  s$: 0.75,
  inr: 0.012,
  '₹': 0.012,
};

const CURRENCY =
  /(ca\$|c\$|a\$|s\$|\$|€|£|₹|\b(?:usd|eur|gbp|cad|aud|chf|sgd|inr)\b)/i;
const AMOUNT =
  /(ca\$|c\$|a\$|s\$|\$|€|£|₹|\b(?:usd|eur|gbp|cad|aud|chf|sgd|inr)\s?)?\s?(\d{1,3}(?:[,.]\d{3})+|\d+(?:\.\d+)?)\s?([kKmM])?(?![\d%])/g;

/** "145k-165k": a range in thousands, with or without a currency. */
const K_RANGE = /\b\d{2,3}\s?[kK]\s?(?:[-–—]|to)\s?\d{2,3}\s?[kK]\b/;

/** Whether a header segment states pay. */
export const isPay = (segment: string) =>
  (CURRENCY.test(segment) && /\d/.test(segment)) || K_RANGE.test(segment);

const SIGN = '(?:ca\\$|c\\$|a\\$|s\\$|\\$|€|£|₹)';
/** A pay range in a post's text: "$150K–$220K", "€60,000 to €80,000". */
const RANGE = new RegExp(
  `${SIGN}\\s?\\d[\\d,.]*\\s?[kK]?\\s?(?:[-–—]|to)\\s?${SIGN}?\\s?\\d[\\d,.]*\\s?[kK]?(?:\\s?(?:USD|EUR|GBP|CAD|AUD)|\\s?\\/\\s?(?:yr|year|hr|hour|month))?`
);

/** Pay the text states as a range, when the header gives none. */
export const payInText = (text: string): string | null =>
  RANGE.exec(text)?.[0]?.trim() ?? null;

const per = (text: string) =>
  /\/\s?(?:hr|hour)\b|per hour|hourly|an hour/i.test(text)
    ? 2000
    : /\/\s?(?:mo|month)\b|per month|monthly|a month/i.test(text)
    ? 12
    : 1;

const value = (digits: string, scale: string | undefined) => {
  const n = Number(digits.replace(/[,.](?=\d{3}\b)/g, ''));
  const s = scale?.toLowerCase();
  return s === 'k' ? n * 1_000 : s === 'm' ? n * 1_000_000 : n;
};

/** The first pay range stated, as annual USD; nulls when it can't be read. */
export const annualPay = (
  text: string
): { salaryMin: number | null; salaryMax: number | null } => {
  const none = { salaryMin: null, salaryMax: null };
  const currency = CURRENCY.exec(text)?.[1]?.toLowerCase().trim() ?? '$';
  const rate = RATES[currency];
  if (!rate) return none;
  const amounts = [...text.matchAll(AMOUNT)]
    .filter((m) => m[1] || m[3])
    .slice(0, 2)
    .map((m) => ({ n: value(m[2] ?? '', m[3]), scale: m[3] }));
  const [low, high] = amounts;
  if (!low) return none;
  // "$160–220K": the scale written once applies to both ends.
  const lowN =
    high && !low.scale && high.scale && low.n < 1_000
      ? value(String(low.n), high.scale)
      : low.n;
  const times = per(text) * rate;
  const min = Math.round(lowN * times);
  const max = Math.round((high?.n ?? low.n) * times);
  // Below this it is not a salary (equity, bonuses, a count read wrong).
  if (min < 10_000 || max < min || max > 2_000_000) return none;
  // "Up to $300k" states a ceiling only.
  const ceiling = !high && /\bup to\b/i.test(text);
  return { salaryMin: ceiling ? null : min, salaryMax: max };
};
