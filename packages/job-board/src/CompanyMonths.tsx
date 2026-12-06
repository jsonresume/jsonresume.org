import { Text } from '@jsonresume/ui';
import * as s from './job.css';

const SHORT = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
/** "2026-12" → "Dec 2026". */
const label = (month: string) =>
  `${SHORT[Number(month.slice(5, 7)) - 1] ?? ''} ${month.slice(0, 4)}`;

/**
 * The "Who is hiring?" threads a company posted in, newest first: how
 * regularly it hires there. Months with a page of their own link to it.
 */
export function CompanyMonths({
  name,
  months,
  href,
}: {
  name: string;
  months: ReadonlyArray<string>;
  /** A month's page, or undefined for a month without one. */
  href?: (month: string) => string | undefined;
}) {
  const first = months[months.length - 1];
  if (!first) return null;
  const link = (m: string) => {
    const to = href?.(m);
    return to ? <a href={to}>{label(m)}</a> : label(m);
  };
  return (
    <section aria-label={`Months ${name} posted in`}>
      <Text size="sm" tone="muted">
        {months.length === 1 ? (
          <>Posted in one Hacker News “Who is hiring?” thread, {link(first)}.</>
        ) : (
          // Not "since": the posts kept here start in Sep 2023, not
          // necessarily the company's first.
          `Posted in ${months.length} Hacker News “Who is hiring?” threads:`
        )}
      </Text>
      {months.length > 1 && (
        <ul className={s.monthList}>
          {months.map((m) => (
            <li key={m}>{link(m)}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
