import { BarList, Heading } from '@jsonresume/ui';
import type { HiringTrends } from '@repo/api';
import { countryName, monthLabel } from './format';
import * as s from './trends.css';

/**
 * Where the people seeking work are, against the job posts open to them:
 * the US has most of both; elsewhere, most of what's open is remote.
 */
export function Reach({
  trends,
  boardHref,
  countryHref,
}: {
  trends: HiringTrends;
  /** The job board showing only the jobs open to people in a country. */
  boardHref: (code: string) => string;
  /** The country's own page, when it has one. */
  countryHref: (code: string) => string | undefined;
}) {
  const reach = trends.reach;
  const us = reach.find((r) => r.code === 'US');
  const others = reach.filter((r) => r.code !== 'US');
  // The country with the most people seeking work per post open to them.
  const stretched = [...others].sort(
    (a, b) => b.seekers / Math.max(b.open, 1) - a.seekers / Math.max(a.open, 1)
  )[0];
  if (!us || !stretched) return null;
  const span = `${monthLabel(trends.window.from)} to ${monthLabel(
    trends.window.to
  )}`;
  return (
    <section className={s.section} aria-labelledby="reach">
      <Heading level={2} size="section" id="reach">
        Where the jobs are, where the people are
      </Heading>
      <p className={s.summary}>
        From {span}, someone seeking work in the US could apply to {us.open} of
        the {trends.window.posts} job posts, {us.local} of them based there. In{' '}
        {countryName(stretched.code)}, where {stretched.seekers} people posted
        in “Who wants to be hired?”, {stretched.open} were open to them, and{' '}
        {stretched.local} based there; {stretched.anywhere} of those were open
        anywhere.
      </p>
      <div className={s.pair}>
        <BarList
          title="Job posts open to someone in each country"
          items={reach.map((r) => ({
            label: countryName(r.code),
            value: r.open,
            detail: `${r.local} based there · ${r.remote} remote for the region`,
            href: boardHref(r.code),
          }))}
          valueLabel="Posts"
          itemLabel="Country"
          limit={reach.length}
        />
        <BarList
          title="People seeking work in each country"
          items={reach.map((r) => {
            const href = countryHref(r.code);
            return {
              label: countryName(r.code),
              value: r.seekers,
              ...(href ? { href } : {}),
            };
          })}
          valueLabel="People"
          itemLabel="Country"
          limit={reach.length}
        />
      </div>
      <p className={s.note}>
        A post is open to someone in a country when it is based there, or remote
        and open to their region (“Europe”, “LATAM”) or anywhere. Every country
        in a region shares its remote posts. People seeking work are those who
        name their country in “Who wants to be hired?”, in countries with 20 or
        more.
      </p>
    </section>
  );
}
