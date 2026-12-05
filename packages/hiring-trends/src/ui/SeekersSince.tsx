import { BarList, Heading, TimeSeriesChart } from '@jsonresume/ui';
import type { HiringTrends, SeekerShift } from '@repo/api';
import { percent, percentValue } from './format';
import * as s from './trends.css';

const pts = (v: number) => Math.round(Math.abs(v) * 1000) / 10;

/** Shifts by points moved, the share then and now as detail. */
const shiftItems = (
  shifts: ReadonlyArray<SeekerShift>,
  skillHref: (key: string) => string
) =>
  shifts.map((shift) => ({
    label: shift.name,
    value: pts(shift.to - shift.from),
    detail: `${percent(shift.from)} → ${percent(shift.to)}`,
    ...(shift.tracked ? { href: skillHref(shift.key) } : {}),
  }));

/**
 * "Who wants to be hired?" since 2014: where people want to work, and the
 * skills they list more and less than they did. From each post's template
 * lines, which reach back further than the job posts are read.
 */
export function SeekersSince({
  trends,
  skillHref,
}: {
  trends: HiringTrends;
  skillHref: (key: string) => string;
}) {
  const since = trends.seekersSince;
  const first = since?.years[0];
  const last = since?.years[since.years.length - 1];
  if (!since || !first || !last) return null;
  const newest = trends.months[trends.months.length - 1]?.month.slice(0, 4);
  const now = last.year === newest ? `${last.year} so far` : last.year;
  return (
    <section className={s.section} aria-labelledby="seekers-since">
      <Heading level={2} size="section" id="seekers-since">
        People seeking work since {since.from}
      </Heading>
      <p className={s.summary}>
        In {first.year}, {percent(first.onsiteOnly)} of the people posting in
        “Who wants to be hired?” would not work remotely; in {now},{' '}
        {percent(last.onsiteOnly)}. {percent(first.relocate)} were willing to
        relocate, against {percent(last.relocate)} now, and{' '}
        {percent(first.outsideUs)} were outside the US, against{' '}
        {percent(last.outsideUs)}.
      </p>
      <TimeSeriesChart
        title="Where people seeking work will work"
        summary={`Of each year's "Who wants to be hired?" posts that answer the line: those willing to relocate, and those who won't work remotely, ${since.from} to ${since.to}.`}
        data={since.years.map((y) => ({
          date: `${y.year}-01-01`,
          values: {
            relocate: Math.round(y.relocate * 1000) / 10,
            onsite: Math.round(y.onsiteOnly * 1000) / 10,
          },
        }))}
        series={[
          { key: 'relocate', label: 'Willing to relocate', mark: 'line' },
          { key: 'onsite', label: 'Won’t work remotely', mark: 'line' },
        ]}
        formatValue={percentValue}
        formatDate={(date) => date.slice(0, 4)}
      />
      <div className={s.pair}>
        <BarList
          title={`Listed more than in ${since.from}`}
          items={shiftItems(since.rising, skillHref)}
          formatValue={(v) => `+${v} pts`}
          valueLabel="Change in share of seekers"
          itemLabel="Skill"
          limit={10}
        />
        <BarList
          title={`Listed less than in ${since.from}`}
          items={shiftItems(since.falling, skillHref)}
          formatValue={(v) => `−${v} pts`}
          valueLabel="Change in share of seekers"
          itemLabel="Skill"
          limit={10}
        />
      </div>
    </section>
  );
}
