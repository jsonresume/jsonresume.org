/**
 * A post's salaryMin and salaryMax are annual US dollars, converted by the
 * parser when the post pays by the hour or month or in another currency.
 * Converted numbers are fine for ranking and filters, but pages and Google
 * should then show the pay as the post states it, not as a dollar salary.
 */
const OTHER_CURRENCY =
  /[€£¥₹₩₽₪₺]|\b(?:EUR|GBP|CHF|SEK|NOK|DKK|INR|CAD|AUD|NZD|JPY|PLN|BRL|SGD|HKD|ZAR|ILS|CZK|HUF|RON|TRY|MXN|LPA|lakhs?)\b|\b(?:R|CA|C|A|AU|NZ|S|HK|MX)\$/i;

const PER_PERIOD =
  /\/\s*(?:h|hr|hour|d|day|wk|week|mo|month)\b|\b(?:hourly|daily|weekly|monthly|per\s+(?:hour|day|week|month)|an?\s+(?:hour|day|week|month)|day\s+rate)\b/i;

/** True when the post's own words state the pay as US dollars a year (or say nothing to the contrary). */
export const payInUsdPerYear = (salary: string | null): boolean =>
  !salary || !(OTHER_CURRENCY.test(salary) || PER_PERIOD.test(salary));
