import { Heading, TimeSeriesChart } from '@jsonresume/ui';
import type { SkillTrend } from '@repo/api';
import { percent, percentValue } from './format';
import * as s from './trends.css';

/**
 * A skill in job posts year by year since 2011: found by its name in each
 * post's text, as no parser read the older threads, so it counts posts
 * that mention it rather than ask for it.
 */
export function MentionYears({ trend }: { trend: SkillTrend }) {
  const years = trend.mentionYears ?? [];
  const first = years[0];
  const last = years[years.length - 1];
  if (!first || !last || years.length < 3) return null;
  const peak = years.reduce((a, b) => (b.share > a.share ? b : a), first);
  const newest = trend.months[trend.months.length - 1]?.month.slice(0, 4);
  const label = (year: string) => (year === newest ? `${year} so far` : year);
  const peaked =
    peak.year !== first.year && peak.year !== last.year
      ? ` It peaked in ${peak.year}, at ${percent(peak.share)}.`
      : '';
  // A skill too new (or too rare) to show at first: say when it took off.
  const arrived = years.find((y) => y.share >= 0.01);
  const start =
    first.share < 0.01 && arrived && arrived !== last
      ? `Fewer than 1% of “Who is hiring?” posts named ${trend.name} until ${arrived.year}`
      : `In ${first.year}, ${percent(
          first.share
        )} of “Who is hiring?” posts named ${trend.name}`;
  return (
    <section className={s.section} aria-labelledby="mentions-since">
      <Heading level={2} size="section" id="mentions-since">
        In job posts since {first.year}
      </Heading>
      <p className={s.summary}>
        {start}; in {label(last.year)}, {percent(last.share)}.{peaked}
      </p>
      <TimeSeriesChart
        title={`Job posts naming ${trend.name}`}
        summary={`The share of each year's "Who is hiring?" posts that name ${trend.name}, from ${first.year} to ${last.year}.`}
        data={years.map((y) => ({
          date: `${y.year}-01-01`,
          values: { share: Math.round(y.share * 1000) / 10 },
        }))}
        series={[{ key: 'share', label: 'Of job posts', mark: 'line' }]}
        formatValue={percentValue}
        formatDate={(date) => date.slice(0, 4)}
      />
      <p className={s.note}>
        Found by the skill’s name in each post’s text, so a post that mentions{' '}
        {trend.name} counts as well as one that asks for it; the monthly figures
        above count only what posts ask for.
      </p>
    </section>
  );
}
