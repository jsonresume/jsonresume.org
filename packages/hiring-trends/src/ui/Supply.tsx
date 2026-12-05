import { BarList, Heading } from '@jsonresume/ui';
import type { HiringTrends, SkillSupply } from '@repo/api';
import { monthLabel } from './format';
import * as s from './trends.css';

/** "3.2 per job post". */
export const perJobText = (perJob: number) =>
  `${perJob >= 10 ? Math.round(perJob) : perJob.toFixed(1)} per job post`;

const items = (
  supply: ReadonlyArray<SkillSupply>,
  href: (key: string) => string,
  value: (skill: SkillSupply) => number
) =>
  supply.map((skill) => ({
    label: skill.name,
    value: Math.round(value(skill) * 10) / 10,
    href: href(skill.key),
    detail: `${skill.seekers} seekers, ${skill.jobs} job posts`,
  }));

/**
 * People offering each skill ("Who wants to be hired?") against posts
 * asking for it: where it's crowded, and where it's scarce.
 */
export function Supply({
  trends,
  skillHref,
}: {
  trends: HiringTrends;
  skillHref: (key: string) => string;
}) {
  if (trends.supply.length < 4) return null;
  const half = Math.min(10, Math.floor(trends.supply.length / 2));
  const crowded = trends.supply.slice(0, half);
  const scarce = trends.supply.slice(-half).reverse();
  const span = `${monthLabel(trends.window.from)}–${monthLabel(
    trends.window.to
  )}`;
  const format = (v: number) => `${v}`;
  return (
    <section className={s.section} aria-labelledby="supply">
      <Heading level={2} size="section" id="supply">
        Supply and demand
      </Heading>
      <p className={s.note}>
        People listing a skill in “Ask HN: Who wants to be hired?” for every job
        post asking for it, {span}. Above 1, more people offer it than posts ask
        for it.
      </p>
      <div className={s.pair}>
        <BarList
          title="Most people per job post"
          items={items(crowded, skillHref, (k) => k.perJob)}
          formatValue={format}
          valueLabel="Seekers per post"
          itemLabel="Skill"
          limit={10}
        />
        <BarList
          title="Most job posts per person"
          items={items(scarce, skillHref, (k) =>
            k.seekers > 0 ? k.jobs / k.seekers : 0
          )}
          formatValue={format}
          valueLabel="Posts per seeker"
          itemLabel="Skill"
          limit={10}
        />
      </div>
    </section>
  );
}
