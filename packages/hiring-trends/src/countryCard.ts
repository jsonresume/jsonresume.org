import type { CountryTrend } from '@repo/api';
import { cardHtml, monthName, type CardStat } from './cardShell';

const OPEN = '#1f6feb';
const SEEKING = '#d9622b';
const pct = (share: number) => `${Math.round(share * 100)}%`;
const usd = (n: number) => `$${Math.round(n / 1000)}k`;

/**
 * A country page's card: the job posts open to someone there, the people
 * there seeking work, stated pay of the remote posts open to them, and both
 * month by month once three complete months are read.
 */
export function countryCardHtml(trend: CountryTrend, path: string): string {
  const span = `${monthName(trend.from)} to ${monthName(trend.to)}`;
  const stats: CardStat[] = [
    {
      value: String(trend.open),
      label: 'job posts open to them',
      note: `${pct(trend.open / Math.max(trend.posts, 1))} of ${trend.posts}, ${
        trend.local
      } based there`,
    },
    {
      value: String(trend.seekers),
      label: 'people seeking work',
      ...(trend.wouldRelocate === null
        ? {}
        : { note: `${pct(trend.wouldRelocate)} would relocate` }),
    },
  ];
  if (trend.remotePay)
    stats.push({
      value: usd(trend.remotePay.median),
      label: 'median stated pay',
      note: 'remote posts open to them',
    });
  const months = trend.months.filter((m) => m.complete);
  const charted = months.length >= 3;
  const skills = trend.asked.slice(0, 5).map((s) => s.name);
  return cardHtml({
    title: `Hacker News jobs open to people in ${trend.name}`,
    stats,
    series: charted
      ? [
          {
            label: 'Job posts open to them',
            color: OPEN,
            values: months.map((m) => m.open),
          },
          {
            label: 'People seeking work',
            color: SEEKING,
            values: months.map((m) => m.seekers),
          },
        ]
      : [],
    span: charted
      ? `${monthName(months[0]?.month ?? '')} to ${monthName(
          months[months.length - 1]?.month ?? ''
        )}`
      : span,
    url: `jsonresume.org${path}`,
    ...(skills.length > 0
      ? { line: `Posts open to them ask most for ${skills.join(', ')}` }
      : {}),
  });
}
