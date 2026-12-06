import {
  BarList,
  BreadcrumbItem,
  Breadcrumbs,
  Container,
  Heading,
  Section,
  StatTile,
  TimeSeriesChart,
} from '@jsonresume/ui';
import type { CountryTrend } from '@repo/api';
import { monthLabel, monthOfDate, percent, percentValue, usd } from './format';
import { CountryWork } from './CountryWork';
import * as s from './trends.css';

export interface CountryLinks {
  board: string;
  /** The board showing only the jobs open to someone in a country. */
  jobs: (code: string) => string;
  trends: string;
  skill: (key: string) => string;
}

const pct = (share: number) => Math.round(share * 1000) / 10;

/** /jobs/trends/countries/:country: one country in both monthly threads. */
export function CountryPage({
  trend,
  links,
}: {
  trend: CountryTrend;
  links: CountryLinks;
}) {
  const span = `${monthLabel(trend.from)}–${monthLabel(trend.to)}`;
  const complete = trend.months.filter((m) => m.complete);
  const perPost = trend.open > 0 ? trend.seekers / trend.open : 0;
  const skill = (k: CountryTrend['asked'][number]) =>
    k.tracked ? { href: links.skill(k.key) } : {};
  return (
    <Section spacing="lg">
      <Container size="wide">
        <Breadcrumbs className={s.crumbs}>
          <BreadcrumbItem href={links.board}>Jobs</BreadcrumbItem>
          <BreadcrumbItem href={links.trends}>Trends</BreadcrumbItem>
          <BreadcrumbItem current>{trend.name}</BreadcrumbItem>
        </Breadcrumbs>
        <div className={s.page}>
          <header className={s.header}>
            <Heading level={1} size="title">
              Hacker News jobs open to people in {trend.name}
            </Heading>
            <p className={s.lede}>
              From {span}, {trend.open} of the {trend.posts} “Who is hiring?”
              job posts were open to someone in {trend.name}: {trend.local}{' '}
              based there, {trend.remote} remote for its region and{' '}
              {trend.anywhere} remote from anywhere. {trend.seekers} people in{' '}
              {trend.name} posted in “Who wants to be hired?”
              {trend.open > 0
                ? `, ${perPost.toFixed(1)} for each post open to them`
                : ''}
              .{' '}
              <a href={links.jobs(trend.code)}>
                See the open jobs they can apply to
              </a>
              .
            </p>
          </header>
          <div className={s.stats}>
            <StatTile
              label={`Posts open to them, ${span}`}
              value={String(trend.open)}
              note={`${percent(trend.open / Math.max(trend.posts, 1))} of ${
                trend.posts
              } posts`}
            />
            <StatTile
              label="People there seeking work"
              value={String(trend.seekers)}
              note={
                trend.wouldRelocate === null
                  ? undefined
                  : `${percent(trend.wouldRelocate)} would relocate`
              }
            />
            {trend.remotePay && (
              <StatTile
                label="Median stated pay, remote posts open to them"
                value={usd(trend.remotePay.median)}
                note={
                  trend.localPay
                    ? `${usd(trend.localPay.median)} for posts based there`
                    : `${trend.remotePay.n} posts state pay`
                }
              />
            )}
          </div>
          {complete.length >= 3 && (
            <section className={s.section} aria-labelledby="months">
              <Heading level={2} size="section" id="months">
                Each month
              </Heading>
              <TimeSeriesChart
                title={`Job posts open to people in ${trend.name}, and people there seeking work`}
                summary={`Each month's “Who is hiring?” posts open to someone in ${trend.name}, against the “Who wants to be hired?” posts from people there.`}
                data={complete.map((m) => ({
                  date: `${m.month}-01`,
                  values: { open: m.open, seekers: m.seekers },
                }))}
                series={[
                  { key: 'open', label: 'Job posts open to them' },
                  { key: 'seekers', label: 'People seeking work' },
                ]}
                formatDate={monthOfDate}
              />
            </section>
          )}
          <div className={s.pair}>
            <BarList
              title="Skills the posts open to them ask for"
              items={trend.asked.map((k) => ({
                label: k.name,
                value: pct(k.asked),
                detail: `${percent(k.offered)} of people there list it`,
                ...skill(k),
              }))}
              formatValue={percentValue}
              valueLabel="Of posts open to them"
              itemLabel="Skill"
              limit={trend.asked.length}
              emptyLabel="Too few posts to say."
            />
            <BarList
              title={`Skills people in ${trend.name} offer`}
              items={trend.offered.map((k) => ({
                label: k.name,
                value: pct(k.offered),
                detail: `asked by ${percent(k.asked)} of posts open to them`,
                ...skill(k),
              }))}
              formatValue={percentValue}
              valueLabel="Of people seeking work"
              itemLabel="Skill"
              limit={trend.offered.length}
              emptyLabel="Too few people to say."
            />
          </div>
          <CountryWork trend={trend} span={span} />
          <p className={s.note}>
            A post is open to someone in {trend.name} when it is based there, or
            remote and open to its region (“Europe”, “LATAM”) or anywhere, as
            each post says, read by AI. People seeking work are those who name
            their country in “Who wants to be hired?”. Pay is the middle of each
            stated range, in annual USD. <a href={links.trends}>All trends</a>.
          </p>
        </div>
      </Container>
    </Section>
  );
}
