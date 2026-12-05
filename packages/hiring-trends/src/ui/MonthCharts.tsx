import { Heading, LineChart, TimeSeriesChart } from '@jsonresume/ui';
import type { HiringTrends, MonthTrend } from '@repo/api';
import { monthLabel, monthOfDate, monthShort, stated } from './format';
import * as s from './trends.css';

/** Every thread since 2011: the long view, counted without reading a post. */
export function History({ trends }: { trends: HiringTrends }) {
  const all = trends.history.filter((m) => m.jobs !== null);
  // From the first seekers thread (July 2014): before it, the chart would
  // draw nobody looking for work rather than no thread.
  const start = all.findIndex((m) => m.seekers !== null);
  const months = start > 0 ? all.slice(start) : all;
  const first = all[0];
  if (months.length < 24 || !first) return null;
  const peak = months.reduce((a, b) => ((b.jobs ?? 0) > (a.jobs ?? 0) ? b : a));
  const both = months.every((m) => m.seekers !== null);
  return (
    <section className={s.section} aria-labelledby="history">
      <Heading level={2} size="section" id="history">
        Since {monthLabel(months[0]?.month ?? '')}
      </Heading>
      <TimeSeriesChart
        title="Posts in every thread"
        summary="Top-level posts in every monthly “Who is hiring?” and “Who wants to be hired?” thread since July 2014."
        data={months.map((m) => ({
          date: `${m.month}-01`,
          values: {
            jobs: m.jobs ?? 0,
            ...(m.seekers !== null ? { seekers: m.seekers } : {}),
          },
        }))}
        series={[
          { key: 'jobs', label: 'Job posts' },
          ...(both
            ? [
                {
                  key: 'seekers',
                  label: 'People seeking work',
                  mark: 'line' as const,
                },
              ]
            : []),
        ]}
        formatDate={monthOfDate}
      />
      <p className={s.note}>
        Every post in each thread as Hacker News counts it today (posts deleted
        since aren’t counted). The busiest month was {monthLabel(peak.month)},
        with {peak.jobs} job posts. “Who is hiring?” goes back to{' '}
        {monthLabel(first.month)}, with {first.jobs} posts in its first thread.
      </p>
    </section>
  );
}

/** Job posts and seekers in the months read in full. */
export function PostsChart({
  complete,
  gaps,
}: {
  complete: ReadonlyArray<MonthTrend>;
  gaps: ReadonlyArray<string>;
}) {
  return (
    <section className={s.section} aria-labelledby="posts">
      <Heading level={2} size="section" id="posts">
        Posts each month
      </Heading>
      <TimeSeriesChart
        title="Job posts and people seeking work"
        summary="Job posts in each month’s “Who is hiring?” thread, and posts in its “Who wants to be hired?” thread."
        data={complete.map((m) => ({
          date: `${m.month}-01`,
          values: {
            posts: m.posts,
            ...(m.seekers !== null ? { seekers: m.seekers } : {}),
          },
        }))}
        series={[
          { key: 'posts', label: 'Job posts' },
          ...(complete.every((m) => m.seekers !== null)
            ? [
                {
                  key: 'seekers',
                  label: 'People seeking work',
                  mark: 'line' as const,
                },
              ]
            : []),
        ]}
        formatDate={monthOfDate}
      />
      {gaps.length > 0 && (
        <p className={s.note}>
          No thread imported for {gaps.map(monthLabel).join(', ')}.
        </p>
      )}
    </section>
  );
}

const WHERE = {
  onsite: 'On-site',
  hybrid: 'Hybrid',
  region: 'Remote, in a region',
  anywhere: 'Remote, anywhere',
} as const;

/** Shares of posts by where the work is, month by month. */
export function WhereChart({
  complete,
}: {
  complete: ReadonlyArray<MonthTrend>;
}) {
  return (
    <section className={s.section} aria-labelledby="where">
      <Heading level={2} size="section" id="where">
        Where the work is
      </Heading>
      <LineChart
        title="Share of posts by where the work is"
        summary="Of posts that say where the work is, the share on-site, hybrid, remote within a region and remote from anywhere, each month."
        labels={complete.map((m, i) =>
          // Every other month when there are many, so labels don't collide.
          complete.length > 8 && (complete.length - 1 - i) % 2
            ? ''
            : monthShort(m.month)
        )}
        series={(Object.keys(WHERE) as Array<keyof typeof WHERE>).map((k) => ({
          name: WHERE[k],
          values: complete.map((m) =>
            Math.round((m.remote[k] / Math.max(stated(m.remote), 1)) * 100)
          ),
        }))}
        formatValue={(v) => `${v}%`}
      />
      <p className={s.note}>
        “Remote” usually comes with a region: US-only, Europe, a time zone. Only
        posts that say anyone may apply count as anywhere.
      </p>
    </section>
  );
}
