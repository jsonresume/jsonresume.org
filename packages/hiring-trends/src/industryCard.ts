import type { IndustryTrend } from '@repo/api';
import { cardHtml, monthName, type CardStat } from './cardShell';

const SHARE = '#1f6feb';
const pct = (share: number) => `${Math.round(share * 100)}%`;
const usd = (n: number) => `$${Math.round(n / 1000)}k`;

/**
 * An industry page's card: its share of job posts, how remote it is, its
 * stated pay against every post, and its share month by month once three
 * complete months are read (until then, the skills it asks for most).
 */
export function industryCardHtml(trend: IndustryTrend, path: string): string {
  const { onsite, hybrid, region, anywhere } = trend.remote;
  const stated = onsite + hybrid + region + anywhere;
  const span =
    trend.from === trend.to
      ? monthName(trend.from)
      : `${monthName(trend.from)} to ${monthName(trend.to)}`;
  const stats: CardStat[] = [
    { value: pct(trend.share), label: 'of job posts', note: span },
  ];
  if (stated > 0)
    stats.push({
      value: pct((region + anywhere) / stated),
      label: 'remote',
      note: `${pct(anywhere / stated)} from anywhere`,
    });
  if (trend.pay)
    stats.push({
      value: usd(trend.pay.median),
      label: 'median stated pay',
      ...(trend.allPay
        ? { note: `${usd(trend.allPay.median)} across all posts` }
        : {}),
    });
  const months = trend.months.filter((m) => m.complete);
  const charted = months.length >= 3;
  const skills = trend.skills.slice(0, 5).map((s) => s.name);
  return cardHtml({
    title: `${trend.name} jobs on Hacker News`,
    stats,
    series: charted
      ? [
          {
            label: 'Of job posts',
            color: SHARE,
            values: months.map((m) => m.share),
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
      ? { line: `Asks most for ${skills.join(', ')}` }
      : {}),
  });
}
