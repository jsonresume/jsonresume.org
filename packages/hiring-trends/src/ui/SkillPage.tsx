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
import type { SkillTrend } from '@repo/api';
import {
  monthLabel,
  monthOfDate,
  percent,
  percentValue,
  points,
  remoteLabels,
  seniorityLabels,
  stated,
  usd,
} from './format';
import { MentionYears } from './MentionYears';
import { SeekerYears } from './SeekerYears';
import { perJobText } from './Supply';
import * as s from './trends.css';

export interface SkillLinks {
  board: string;
  trends: string;
  /** The board searched for the skill. */
  jobs: (name: string) => string;
  skill: (key: string) => string;
}

/** /jobs/trends/:skill: one skill across the "Who is hiring?" threads. */
export function SkillPage({
  trend,
  links,
}: {
  trend: SkillTrend;
  links: SkillLinks;
}) {
  const { current, pay, allPay } = trend;
  const span = `${monthLabel(trend.window.from)}–${monthLabel(
    trend.window.to
  )}`;
  const remoteBase = Math.max(stated(trend.remote), 1);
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
              How often “Who is hiring?” posts ask for {trend.name}, what they
              pay, and who is hiring.{' '}
              <a href={links.jobs(trend.name)}>See the open jobs</a>.
            </p>
          </header>
          <div className={s.stats}>
            <StatTile
              label={`Of posts, ${span}`}
              value={percent(current.share)}
              note={
                current.before === null
                  ? `${current.posts} posts`
                  : `${points(current.share, current.before)} on a year before`
              }
            />
            {pay && (
              <StatTile
                label="Median stated pay"
                value={usd(pay.median)}
                note={
                  allPay
                    ? `${usd(allPay.median)} across all posts · last 12 months`
                    : `${pay.n} posts · last 12 months`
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
            {trend.supply && (
              <StatTile
                label="People seeking work"
                value={trend.supply.seekers}
                note={perJobText(trend.supply.perJob)}
              />
            )}
            <StatTile
              label="Resumes on JSON Resume"
              value={trend.resumes.toLocaleString('en')}
              note={`list ${trend.name}`}
            />
          </div>
          <section className={s.section} aria-labelledby="share">
            <Heading level={2} size="section" id="share">
              Share of posts each month
            </Heading>
            <TimeSeriesChart
              title={`Posts asking for ${trend.name}`}
              summary={`The share of each month's job posts that ask for ${trend.name}, and of people seeking work who list it.`}
              // The thread in progress is left off: its share is noise.
              data={trend.months
                .filter((m) => m.complete)
                .map((m) => ({
                  date: `${m.month}-01`,
                  values: {
                    share: Math.round(m.share * 1000) / 10,
                    ...(m.seekers !== null
                      ? { seekers: Math.round(m.seekers * 1000) / 10 }
                      : {}),
                  },
                }))}
              series={[
                { key: 'share', label: 'Of job posts' },
                {
                  key: 'seekers',
                  label: 'Of people seeking work',
                  mark: 'line',
                },
              ]}
              formatValue={percentValue}
              formatDate={monthOfDate}
            />
          </section>
          <MentionYears trend={trend} />
          <SeekerYears trend={trend} />
          <div className={s.pair}>
            <BarList
              title={`Asked for with ${trend.name}`}
              items={trend.together.map((t) => ({
                label: t.name,
                value: Math.round(t.share * 100),
                href: links.skill(t.key),
              }))}
              formatValue={percentValue}
              valueLabel={`Of ${trend.name} posts`}
              itemLabel="Skill"
              limit={12}
            />
            <BarList
              title={`Hiring for ${trend.name}, ${span}`}
              items={trend.companies.map((c) => ({
                label: c.name,
                value: c.posts,
              }))}
              valueLabel="Posts"
              itemLabel="Company"
              limit={12}
              emptyLabel="No posts in these months."
            />
          </div>
          <div className={s.pair}>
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
            <BarList
              title="Where the work is"
              items={(['onsite', 'hybrid', 'region', 'anywhere'] as const).map(
                (k) => ({ label: remoteLabels[k], value: trend.remote[k] })
              )}
              valueLabel="Posts"
              itemLabel="Where"
            />
          </div>
          <p className={s.note}>
            From every “Ask HN: Who is hiring?” post since{' '}
            {monthLabel(trend.months[0]?.month ?? '')}, read by AI, and every
            “Who wants to be hired?” post since 2014, read from its template.{' '}
            <a href={links.trends}>How this is made</a>.
          </p>
        </div>
      </Container>
    </Section>
  );
}
