import type { HiringTrends, SkillTrend } from '@repo/api';
import { cardHtml, monthName, type CardStat } from './cardShell';

export { TRENDS_CARD } from './cardShell';

const JOBS = '#1f6feb';
const SEEKERS = '#e8590c';
const pct = (share: number) => `${Math.round(share * 100)}%`;
const signed = (n: number) =>
  `${n > 0 ? '+' : n < 0 ? '−' : '±'}${Math.abs(n)}`;

/**
 * /jobs/trends's link-preview card: the last complete month's job posts
 * against a year before, people seeking work, the remote share, and job
 * posts against seekers month by month.
 */
export function trendsCardHtml(trends: HiringTrends): string | undefined {
  const complete = trends.months.filter((m) => m.complete);
  const latest = complete[complete.length - 1];
  if (!latest) return undefined;
  const yearAgo = complete.find(
    (m) =>
      m.month ===
      `${Number(latest.month.slice(0, 4)) - 1}${latest.month.slice(4)}`
  );
  const change =
    yearAgo && yearAgo.posts > 0
      ? Math.round((latest.posts / yearAgo.posts - 1) * 100)
      : undefined;
  const { onsite, hybrid, region, anywhere } = latest.remote;
  const stated = onsite + hybrid + region + anywhere;
  const stats: CardStat[] = [
    {
      value: String(latest.posts),
      label: 'job posts',
      ...(change === undefined
        ? {}
        : { note: `${signed(change)}% on a year before` }),
    },
  ];
  if (latest.seekers !== null)
    stats.push({
      value: String(latest.seekers),
      label: 'people seeking work',
      note: `${(latest.seekers / Math.max(latest.posts, 1)).toFixed(
        1
      )} per job post`,
    });
  if (stated > 0)
    stats.push({
      value: pct((region + anywhere) / stated),
      label: 'remote',
      note: `${pct(anywhere / stated)} from anywhere`,
    });
  const withSeekers = complete.every((m) => m.seekers !== null);
  return cardHtml({
    title: `Hiring on Hacker News, ${monthName(latest.month)}`,
    stats,
    series: [
      { label: 'Job posts', color: JOBS, values: complete.map((m) => m.posts) },
      ...(withSeekers
        ? [
            {
              label: 'People seeking work',
              color: SEEKERS,
              values: complete.map((m) => m.seekers ?? 0),
            },
          ]
        : []),
    ],
    span: `${monthName(complete[0]?.month ?? '')} to ${monthName(
      latest.month
    )}`,
    url: 'jsonresume.org/jobs/trends',
  });
}

/**
 * A skill page's card: its share of job posts and the change on a year
 * before, people seeking work per post, stated pay, and its share of job
 * posts (and of seekers) month by month.
 */
export function skillCardHtml(
  trend: SkillTrend,
  path: string,
  /** The last complete month: the thread in progress is left off the chart. */
  through?: string
): string {
  const { current, supply, pay } = trend;
  const stats: CardStat[] = [
    {
      value: pct(current.share),
      label: 'of job posts',
      ...(current.before === null
        ? {}
        : {
            note: `${signed(
              Math.round((current.share - current.before) * 100)
            )} pts on a year before`,
          }),
    },
  ];
  if (supply && supply.jobs > 0)
    stats.push({
      value: supply.perJob.toFixed(1),
      label: 'people seeking work',
      note: 'per job post asking',
    });
  if (pay)
    stats.push({
      value: `$${Math.round(pay.median / 1000)}k`,
      label: 'median stated pay',
      note: `${pay.n} posts, last 12 months`,
    });
  const months = through
    ? trend.months.filter((m) => m.month <= through)
    : trend.months;
  const withSeekers = months.every((m) => m.seekers !== null);
  return cardHtml({
    title: `${trend.name} jobs on Hacker News`,
    stats,
    series: [
      {
        label: 'Of job posts',
        color: JOBS,
        values: months.map((m) => m.share),
      },
      ...(withSeekers
        ? [
            {
              label: 'Of people seeking work',
              color: SEEKERS,
              values: months.map((m) => m.seekers ?? 0),
            },
          ]
        : []),
    ],
    span: `${monthName(months[0]?.month ?? '')} to ${monthName(
      months[months.length - 1]?.month ?? ''
    )}`,
    url: `jsonresume.org${path}`,
  });
}
