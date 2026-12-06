import { BarList, Heading, TimeSeriesChart } from '@jsonresume/ui';
import type { HiringTrends, MentionShift } from '@repo/api';
import { percent, percentValue } from './format';
import * as s from './trends.css';

const pts = (v: number) => Math.round(Math.abs(v) * 1000) / 10;
const link = (shift: MentionShift, skillHref: (key: string) => string) =>
  shift.tracked ? { href: skillHref(shift.key) } : {};

/**
 * "Who is hiring?" since 2011 by the skills posts name: what rose most
 * since the first year, and what fell furthest from its peak. Keyword
 * matched, as no parser read the older threads.
 */
export function MentionsSince({
  trends,
  skillHref,
}: {
  trends: HiringTrends;
  skillHref: (key: string) => string;
}) {
  const since = trends.mentionsSince;
  const riser = since?.rising[0];
  const fader = since?.faded[0];
  if (!since || !riser || !fader) return null;
  const newest = trends.months[trends.months.length - 1]?.month.slice(0, 4);
  const now = since.to === newest ? `${since.to} so far` : since.to;
  return (
    <section className={s.section} aria-labelledby="mentions-since">
      <Heading level={2} size="section" id="mentions-since">
        Skills in job posts since {since.from}
      </Heading>
      <p className={s.summary}>
        {riser.name} went from {percent(riser.from)} of “Who is hiring?” posts
        in {since.from} to {percent(riser.to)} in {now}. {fader.name}, named in{' '}
        {percent(fader.peak)} of them in {fader.peakYear}, is down to{' '}
        {percent(fader.to)}.
      </p>
      <TimeSeriesChart
        title="Job posts naming each skill"
        summary={`The share of each year's "Who is hiring?" posts naming ${since.lines
          .map((l) => l.name)
          .join(', ')}, ${since.from} to ${since.to}.`}
        data={since.years.map((y, i) => ({
          date: `${y.year}-01-01`,
          values: Object.fromEntries(
            since.lines.map((l) => [
              l.key,
              Math.round((l.shares[i] ?? 0) * 1000) / 10,
            ])
          ),
        }))}
        series={since.lines.map((l) => ({
          key: l.key,
          label: l.name,
          mark: 'line' as const,
        }))}
        formatValue={percentValue}
        formatDate={(date) => date.slice(0, 4)}
      />
      <div className={s.pair}>
        <BarList
          title={`Named more than in ${since.from}`}
          items={since.rising.map((x) => ({
            label: x.name,
            value: pts(x.to - x.from),
            detail: `${percent(x.from)} → ${percent(x.to)}`,
            ...link(x, skillHref),
          }))}
          formatValue={(v) => `+${v} pts`}
          valueLabel="Change in share of posts"
          itemLabel="Skill"
          limit={10}
        />
        <BarList
          title="Furthest below their peak"
          items={since.faded.map((x) => ({
            label: x.name,
            value: pts(x.peak - x.to),
            detail: `${percent(x.peak)} in ${x.peakYear} → ${percent(x.to)}`,
            ...link(x, skillHref),
          }))}
          formatValue={(v) => `−${v} pts`}
          valueLabel="Below the peak"
          itemLabel="Skill"
          limit={10}
        />
      </div>
      <p className={s.note}>
        Found by each skill’s name in every post’s text since {since.from} (
        {since.years.reduce((n, y) => n + y.posts, 0).toLocaleString('en-US')}{' '}
        posts), so a post that mentions a skill counts as well as one that asks
        for it.
        {since.faded.some((x) => x.key === 'javascript')
          ? ' JavaScript’s fall is partly in the words: posts now name TypeScript and React instead.'
          : ''}
      </p>
    </section>
  );
}
