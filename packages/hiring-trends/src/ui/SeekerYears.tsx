import { Heading, TimeSeriesChart } from '@jsonresume/ui';
import type { SkillTrend } from '@repo/api';
import { percent, percentValue } from './format';
import * as s from './trends.css';

/**
 * A skill among people seeking work, year by year since 2014: the long
 * view the job posts can't give (they're read consistently from 2025).
 */
export function SeekerYears({ trend }: { trend: SkillTrend }) {
  const years = trend.seekerYears;
  const first = years[0];
  const last = years[years.length - 1];
  if (!first || !last || years.length < 3) return null;
  const newest = trend.months[trend.months.length - 1]?.month.slice(0, 4);
  const lastLabel = last.year === newest ? `${last.year} so far` : last.year;
  return (
    <section className={s.section} aria-labelledby="seekers-since">
      <Heading level={2} size="section" id="seekers-since">
        People seeking work since {first.year}
      </Heading>
      <p className={s.summary}>
        In {first.year}, {percent(first.share)} of the people posting in “Who
        wants to be hired?” listed {trend.name}; in {lastLabel},{' '}
        {percent(last.share)}.
      </p>
      <TimeSeriesChart
        title={`People seeking work who list ${trend.name}`}
        summary={`The share of each year's "Who wants to be hired?" posts listing ${trend.name}, from ${first.year} to ${last.year}.`}
        data={years.map((y) => ({
          date: `${y.year}-01-01`,
          values: { share: Math.round(y.share * 1000) / 10 },
        }))}
        series={[
          { key: 'share', label: 'Of people seeking work', mark: 'line' },
        ]}
        formatValue={percentValue}
        formatDate={(date) => date.slice(0, 4)}
      />
    </section>
  );
}
