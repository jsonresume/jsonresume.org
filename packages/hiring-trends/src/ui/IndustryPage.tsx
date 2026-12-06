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
import type { IndustryTrend } from '@repo/api';
import {
  monthLabel,
  monthOfDate,
  percent,
  percentValue,
  remoteLabels,
  seniorityLabels,
  stated,
  usd,
} from './format';
import * as s from './trends.css';

export interface IndustryLinks {
  board: string;
  /** The board's open jobs from companies in an industry. */
  jobs: (key: string) => string;
  trends: string;
  skill: (key: string) => string;
}

const stageLabels: Record<string, string> = {
  seed: 'Seed',
  early: 'Series A–B',
  growth: 'Series C or later',
  public: 'Public company',
  bootstrapped: 'Bootstrapped',
  nonprofit: 'Nonprofit',
  government: 'Government',
  agency: 'Agency or consultancy',
};

const pct = (share: number) => Math.round(share * 1000) / 10;

/** /jobs/trends/industries/:industry: one industry in "Who is hiring?". */
export function IndustryPage({
  trend,
  links,
}: {
  trend: IndustryTrend;
  links: IndustryLinks;
}) {
  const { pay, allPay } = trend;
  const span =
    trend.from === trend.to
      ? monthLabel(trend.from)
      : `${monthLabel(trend.from)}–${monthLabel(trend.to)}`;
  const remoteBase = Math.max(stated(trend.remote), 1);
  const complete = trend.months.filter((m) => m.complete);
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
              {trend.name} jobs on Hacker News
            </Heading>
            <p className={s.lede}>
              {trend.name} companies hiring in “Who is hiring?”: how many, how
              remote, what they pay, the skills they ask for and who they are.{' '}
              <a href={links.jobs(trend.key)}>See their open jobs</a>.
            </p>
          </header>
          <div className={s.stats}>
            <StatTile
              label={`Of posts, ${span}`}
              value={percent(trend.share)}
              note={`${trend.posts} posts`}
            />
            {pay && (
              <StatTile
                label="Median stated pay"
                value={usd(pay.median)}
                note={
                  allPay
                    ? `${usd(allPay.median)} across all posts`
                    : `${pay.n} posts`
                }
              />
            )}
            <StatTile
              label="Remote"
              value={percent(
                (trend.remote.region + trend.remote.anywhere) / remoteBase
              )}
              note={`${percent(
                trend.remote.anywhere / remoteBase
              )} from anywhere`}
            />
          </div>
          {complete.length >= 3 && (
            <section className={s.section} aria-labelledby="share">
              <Heading level={2} size="section" id="share">
                Share of posts each month
              </Heading>
              <TimeSeriesChart
                title={`Posts from ${trend.name} companies`}
                summary={`The share of each month's job posts, of those that say what the company works on, from ${trend.name} companies.`}
                data={complete.map((m) => ({
                  date: `${m.month}-01`,
                  values: { share: pct(m.share) },
                }))}
                series={[{ key: 'share', label: 'Of job posts' }]}
                formatValue={percentValue}
                formatDate={monthOfDate}
              />
            </section>
          )}
          <div className={s.pair}>
            <BarList
              title={`Skills ${trend.name} companies ask for`}
              items={trend.skills.map((k) => ({
                label: k.name,
                value: pct(k.share),
                detail: `${percent(k.overall)} of all posts`,
                ...(k.tracked ? { href: links.skill(k.key) } : {}),
              }))}
              formatValue={percentValue}
              valueLabel={`Of ${trend.name} posts`}
              itemLabel="Skill"
              limit={trend.skills.length}
            />
            <BarList
              title={`Hiring, ${span}`}
              items={trend.companies.map((c) => ({
                label: c.name,
                value: c.posts,
              }))}
              valueLabel="Posts"
              itemLabel="Company"
              limit={15}
              emptyLabel="No posts in these months."
            />
          </div>
          <div className={s.pair}>
            <BarList
              title="How far along the companies are"
              items={trend.stages
                .filter((x) => x.posts > 0)
                .map((x) => ({
                  label: stageLabels[x.stage] ?? x.stage,
                  value: x.posts,
                }))}
              valueLabel="Posts"
              itemLabel="Stage"
              limit={8}
              emptyLabel="No posts say."
            />
            <BarList
              title="Level"
              items={trend.seniority
                .filter((l) => l.posts > 0)
                .map((l) => ({
                  label: seniorityLabels[l.seniority] ?? l.seniority,
                  value: l.posts,
                }))}
              valueLabel="Posts"
              itemLabel="Level"
            />
          </div>
          <BarList
            title="Where the work is"
            items={(['onsite', 'hybrid', 'region', 'anywhere'] as const).map(
              (k) => ({ label: remoteLabels[k], value: trend.remote[k] })
            )}
            valueLabel="Posts"
            itemLabel="Where"
          />
          <p className={s.note}>
            From every “Ask HN: Who is hiring?” post since{' '}
            {monthLabel(trend.months[0]?.month ?? '')}, read by AI for what the
            company works on (up to three industries each). Pay is the middle of
            each stated range, in annual USD.{' '}
            <a href={links.trends}>How this is made</a>.
          </p>
        </div>
      </Container>
    </Section>
  );
}
