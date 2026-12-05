import type { HiringTrends, MonthTrend, PayBand } from '@repo/api';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const monthName = (month: string) =>
  `${MONTHS[Number(month.slice(5, 7)) - 1] ?? ''} ${month.slice(0, 4)}`;
const pct = (share: number) => `${Math.round(share * 100)}%`;
const lastYear = (month: string) =>
  `${Number(month.slice(0, 4)) - 1}${month.slice(4)}`;
const remoteShare = (m: MonthTrend) => {
  const { onsite, hybrid, region, anywhere } = m.remote;
  const stated = onsite + hybrid + region + anywhere;
  return stated > 0
    ? { remote: (region + anywhere) / stated, anywhere: anywhere / stated }
    : undefined;
};
const band = (pay: ReadonlyArray<PayBand>, level: PayBand['seniority']) =>
  pay.find((b) => b.seniority === level);

/**
 * The last complete month in a few plain sentences, from the numbers only:
 * the top of /jobs/trends and its description. No sentence for a figure
 * there isn't data for.
 */
export function trendsSummary(trends: HiringTrends): string[] {
  const complete = trends.months.filter((m) => m.complete);
  const latest = complete[complete.length - 1];
  if (!latest) return [];
  const yearAgo = complete.find((m) => m.month === lastYear(latest.month));
  const change =
    yearAgo && yearAgo.posts > 0 ? latest.posts / yearAgo.posts - 1 : undefined;
  const sentences = [
    `${monthName(latest.month)}: ${latest.posts} job posts from ${
      latest.companies
    } companies${
      change !== undefined && yearAgo
        ? `, ${change < 0 ? 'down' : 'up'} ${pct(
            Math.abs(change)
          )} on ${monthName(yearAgo.month)}`
        : ''
    }.`,
  ];
  if (latest.seekers !== null && latest.posts > 0)
    sentences.push(
      `${latest.seekers} people posted that they were looking for work: ${(
        latest.seekers / latest.posts
      ).toFixed(1)} for every job post.`
    );
  const remote = remoteShare(latest);
  if (remote)
    sentences.push(
      `${pct(
        remote.remote
      )} of the jobs that say where they are can be done remotely, ${pct(
        remote.anywhere
      )} from anywhere.`
    );
  const [top] = trends.skills;
  const [rising] = trends.rising;
  if (top) {
    const asked = `${top.name} is asked for most (${pct(top.share)} of posts)`;
    sentences.push(
      rising && rising.key === top.key && top.before !== null
        ? `${asked}, up from ${pct(top.before)} a year before.`
        : rising && rising.before !== null
        ? `${asked}; ${rising.name} rose most on a year before, from ${pct(
            rising.before
          )} to ${pct(rising.share)}.`
        : `${asked}.`
    );
  }
  const senior = band(trends.pay, 'senior');
  if (senior)
    sentences.push(
      `Senior roles that state pay offer $${Math.round(
        senior.median / 1000
      )}k a year at the median.`
    );
  return sentences;
}
