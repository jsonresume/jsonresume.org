import type { HiringTrends } from '@repo/api';
import { monthLabel } from './format';
import * as s from './trends.css';

/**
 * People in the newest "Who wants to be hired?" thread against every month
 * before it, from the thread counts back to 2014 (`history`), so both sides
 * are counted the same way: a record says so, else last month's total.
 */
export const seekersSoFar = (trends: HiringTrends): string | null => {
  const counted = trends.history.filter(
    (m): m is typeof m & { seekers: number } => m.seekers !== null
  );
  const current = counted[counted.length - 1];
  const earlier = counted.slice(0, -1);
  const previous = earlier[earlier.length - 1];
  const first = counted[0];
  if (!current || !previous || !first) return null;
  const people = `${current.seekers.toLocaleString(
    'en-US'
  )} people have posted that they’re looking for work`;
  if (current.seekers > Math.max(...earlier.map((m) => m.seekers)))
    return `${people}, already more than in any month since ${first.month.slice(
      0,
      4
    )}.`;
  return `${people}, against ${previous.seekers.toLocaleString(
    'en-US'
  )} in all of ${monthLabel(previous.month)}.`;
};

/** Each month read in full, newest first, linked to its page. */
export function MonthLinks({
  months,
  href,
}: {
  months: HiringTrends['months'];
  href: (month: string) => string;
}) {
  return (
    <nav aria-label="Each month’s thread">
      <ul className={s.chips}>
        {[...months].reverse().map((m) => (
          <li key={m.month}>
            <a href={href(m.month)}>
              {monthLabel(m.month)}
              {m.complete ? '' : ' so far'}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** The newest thread still taking posts, against earlier months by the same day. */
export function SoFar({ trends }: { trends: HiringTrends }) {
  const last = trends.months[trends.months.length - 1];
  if (!last || last.complete) return null;
  const before = trends.months.filter((m) => m.complete).slice(-6);
  if (before.length === 0) return null;
  const average = Math.round(
    before.reduce((sum, m) => sum + m.early, 0) / before.length
  );
  const days = trends.asOfDay;
  // Only while the newest people thread is this month's too.
  const newest = trends.history[trends.history.length - 1];
  const people = newest?.month === last.month ? seekersSoFar(trends) : null;
  return (
    <p className={s.note}>
      {monthLabel(last.month)} so far: {last.posts} posts in {days}{' '}
      {days === 1 ? 'day' : 'days'}, against {average} on average by day {days}{' '}
      in the six months before.{people ? ` ${people}` : ''}
    </p>
  );
}
