import { BarList, Heading } from '@jsonresume/ui';
import type { HiringTrends, IndustryShare } from '@repo/api';
import { monthLabel, percent, percentValue, usd } from './format';
import { MIN_INDUSTRY_PAGE } from '../slug';
import * as s from './trends.css';

/** Industries this big are compared on how remote they are. */
const REMOTE_MIN_POSTS = 20;
const SHOWN = 12;

const pct = (share: number) => Math.round(share * 1000) / 10;

const detail = (industry: IndustryShare) =>
  [
    `${percent(industry.remote)} remote`,
    industry.payMedian === null ? null : `${usd(industry.payMedian)} median`,
  ]
    .filter(Boolean)
    .join(' · ');

const span = (from: string, to: string) =>
  from === to ? monthLabel(from) : `${monthLabel(from)} to ${monthLabel(to)}`;

/**
 * What the companies hiring work on: AI, business software, healthcare.
 * Read from each post with the company's other facts, from October 2026.
 */
export function Industries({
  trends,
  industryHref,
}: {
  trends: HiringTrends;
  industryHref: (key: string) => string;
}) {
  const read = trends.industries;
  if (!read || read.industries.length === 0) return null;
  const top = read.industries.slice(0, 3);
  const sized = read.industries.filter((i) => i.posts >= REMOTE_MIN_POSTS);
  const byRemote = [...sized].sort((a, b) => b.remote - a.remote);
  const most = byRemote[0];
  const least = byRemote[byRemote.length - 1];
  return (
    <section className={s.section} aria-labelledby="industries">
      <Heading level={2} size="section" id="industries">
        Who’s hiring, by industry
      </Heading>
      <p className={s.summary}>
        Of the {read.posts} posts from {span(read.from, read.to)} that say what
        the company works on, the most common:{' '}
        {top.map((i) => `${i.name}, ${percent(i.share)}`).join('; ')}.
        {most && least && most !== least
          ? ` Most remote: ${most.name}, ${percent(
              most.remote
            )} of posts that say where the work is. Least: ${
              least.name
            }, ${percent(least.remote)}.`
          : ''}
      </p>
      <div className={s.pair}>
        <BarList
          title="What the hiring companies work on"
          items={read.industries.slice(0, SHOWN).map((i) => ({
            label: i.name,
            value: pct(i.share),
            detail: detail(i),
            ...(i.posts >= MIN_INDUSTRY_PAGE
              ? { href: industryHref(i.key) }
              : {}),
          }))}
          formatValue={percentValue}
          valueLabel="Share of posts"
          itemLabel="Industry"
          limit={SHOWN}
        />
        <BarList
          title="How remote each industry is"
          items={sized.map((i) => ({
            label: i.name,
            value: pct(i.remote),
            detail: `of ${i.posts} posts`,
            ...(i.posts >= MIN_INDUSTRY_PAGE
              ? { href: industryHref(i.key) }
              : {}),
          }))}
          formatValue={percentValue}
          valueLabel="Remote"
          itemLabel="Industry"
          limit={sized.length}
        />
      </div>
      <p className={s.note}>
        A company can be in up to three industries, so the shares add up to more
        than 100%. The AI that reads them is generous with second industries,
        business software most: in a check of 120 posts read again, it named
        business software for 47 and a stricter reading for 20. Industries named
        by fewer than 5 posts are left out; pay is shown where 10 or more posts
        state it.
      </p>
    </section>
  );
}
