import { BarList, Heading, Text } from '@jsonresume/ui';
import type { HiringTrends, SkillShare } from '@repo/api';
import {
  countryName,
  monthLabel,
  percent,
  percentValue,
  points,
  seniorityLabels,
  usd,
} from './format';
import * as s from './trends.css';

const windowText = (trends: HiringTrends) =>
  `${monthLabel(trends.window.from)}–${monthLabel(trends.window.to)}`;

const shareItems = (
  shares: ReadonlyArray<SkillShare>,
  href: (key: string) => string,
  detail: (s: SkillShare) => string | undefined
) =>
  shares.map((skill) => {
    const more = detail(skill);
    return {
      label: skill.name,
      value: Math.round(skill.share * 1000) / 10,
      href: href(skill.key),
      ...(more ? { detail: more } : {}),
    };
  });

const change = (s: SkillShare) =>
  s.before === null
    ? undefined
    : `${percent(s.before)} → ${percent(s.share)} (${points(
        s.share,
        s.before
      )})`;

/** The skills asked for most, and those rising and falling against a year before. */
export function Skills({
  trends,
  skillHref,
}: {
  trends: HiringTrends;
  skillHref: (key: string) => string;
}) {
  return (
    <section className={s.section} aria-labelledby="skills">
      <Heading level={2} size="section" id="skills">
        Skills asked for
      </Heading>
      <p className={s.note}>
        Share of the {trends.window.posts} posts in {windowText(trends)} that
        ask for each skill. Names are merged (Node.js, NodeJS and Node JS are
        one skill).
      </p>
      <BarList
        title="Skills asked for most"
        items={shareItems(
          trends.skills.slice(0, 20),
          skillHref,
          () => undefined
        )}
        formatValue={percentValue}
        valueLabel="Of posts"
        itemLabel="Skill"
        limit={20}
      />
      {(trends.rising.length > 0 || trends.falling.length > 0) && (
        <div className={s.pair}>
          <BarList
            title="Rising against a year before"
            items={shareItems(trends.rising, skillHref, change)}
            formatValue={percentValue}
            valueLabel="Of posts"
            itemLabel="Skill"
            limit={10}
          />
          <BarList
            title="Falling against a year before"
            items={shareItems(trends.falling, skillHref, change)}
            formatValue={percentValue}
            valueLabel="Of posts"
            itemLabel="Skill"
            limit={10}
          />
        </div>
      )}
    </section>
  );
}

/** Stated pay by level: median, with the middle half as detail. */
export function PayByLevel({ trends }: { trends: HiringTrends }) {
  return (
    <section className={s.section} aria-labelledby="pay">
      <Heading level={2} size="section" id="pay">
        Pay by level
      </Heading>
      <BarList
        title="Median stated pay, last six months"
        items={trends.pay.map((band) => ({
          label: seniorityLabels[band.seniority] ?? band.seniority,
          value: band.median,
          detail: `middle half ${usd(band.p25)}–${usd(band.p75)} · ${
            band.n
          } posts`,
        }))}
        formatValue={usd}
        valueLabel="Median"
        itemLabel="Level"
        emptyLabel="Too few posts state pay yet."
      />
      <p className={s.note}>
        Annual USD, from posts that state numbers: the middle of each range.
      </p>
    </section>
  );
}

/** Countries named by the window's posts. */
export function Places({
  trends,
  countryHref,
}: {
  trends: HiringTrends;
  /** The country's own page, when it has one. */
  countryHref: (code: string) => string | undefined;
}) {
  return (
    <section className={s.section} aria-labelledby="places">
      <Heading level={2} size="section" id="places">
        Countries
      </Heading>
      <BarList
        title={`Countries named, ${windowText(trends)}`}
        items={trends.places.map((p) => {
          const href = countryHref(p.code);
          return {
            label: countryName(p.code),
            value: Math.round(p.share * 1000) / 10,
            ...(href ? { href } : {}),
          };
        })}
        formatValue={percentValue}
        valueLabel="Of posts naming one"
        itemLabel="Country"
      />
    </section>
  );
}

/** How the numbers are made, and what they leave out. */
export function Method() {
  return (
    <section className={s.method} aria-labelledby="method">
      <Heading level={2} size="section" id="method">
        How this is made
      </Heading>
      <Text size="sm" tone="muted">
        Every top-level comment in the monthly “Ask HN: Who is hiring?” thread
        is a post. Each is read by AI, with the same instructions for every
        month, for its role, company, level, place, remote terms, pay, visa
        sponsorship and skills; posts that aren’t job ads are left out. Posts
        deleted later still count: they were posted. Months read with earlier,
        different instructions aren’t compared, so the detail starts in
        September 2025; the long chart counts every thread’s posts since 2011
        without reading them.
      </Text>
      <Text size="sm" tone="muted">
        A month is its thread. The newest thread is still taking posts, so it is
        compared by day: posts made by the same day of each thread. “Who wants
        to be hired?” posts are read from their template lines (location,
        remote, relocation, technologies); nothing personal is kept. Pay is only
        what posts state, in annual USD. Everything is recomputed hourly from
        the threads; the same numbers are in the API (GET /api/trends) and for
        AI assistants over MCP (get_hiring_trends).
      </Text>
    </section>
  );
}
