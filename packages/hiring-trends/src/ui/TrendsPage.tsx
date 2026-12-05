import {
  BreadcrumbItem,
  Breadcrumbs,
  Container,
  Heading,
  LineChart,
  Section,
  StatTile,
  TimeSeriesChart,
} from '@jsonresume/ui';
import type { HiringTrends, MonthTrend } from '@repo/api';
import { addMonths } from '../post';
import { monthLabel, monthOfDate, percent, stated, usd } from './format';
import { perJobText, Supply } from './Supply';
import { Method, Places, PayByLevel, Skills } from './TrendSections';
import * as s from './trends.css';

export interface TrendLinks {
  board: string;
  skill: (key: string) => string;
}

const remoteShare = (m: MonthTrend) =>
  stated(m.remote) > 0
    ? (m.remote.region + m.remote.anywhere) / stated(m.remote)
    : 0;

/** The newest thread still taking posts, against earlier months by the same day. */
function SoFar({ trends }: { trends: HiringTrends }) {
  const last = trends.months[trends.months.length - 1];
  if (!last || last.complete) return null;
  const before = trends.months.filter((m) => m.complete).slice(-6);
  if (before.length === 0) return null;
  const average = Math.round(
    before.reduce((sum, m) => sum + m.early, 0) / before.length
  );
  const days = trends.asOfDay;
  return (
    <p className={s.note}>
      {monthLabel(last.month)} so far: {last.posts} posts in {days}{' '}
      {days === 1 ? 'day' : 'days'}, against {average} on average by day {days}{' '}
      in the six months before.
    </p>
  );
}

/** /jobs/trends: the Hacker News hiring market, month by month. */
export function TrendsPage({
  trends,
  links,
}: {
  trends: HiringTrends;
  links: TrendLinks;
}) {
  const complete = trends.months.filter((m) => m.complete);
  const latest = complete[complete.length - 1];
  const yearAgo =
    latest && complete.find((m) => m.month === addMonths(latest.month, -12));
  const total = trends.months.reduce((sum, m) => sum + m.posts, 0);
  return (
    <Section spacing="lg">
      <Container size="wide">
        <Breadcrumbs className={s.crumbs}>
          <BreadcrumbItem href={links.board}>Jobs</BreadcrumbItem>
          <BreadcrumbItem current>Trends</BreadcrumbItem>
        </Breadcrumbs>
        <div className={s.page}>
          <header className={s.header}>
            <Heading level={1} size="title">
              Hiring on Hacker News
            </Heading>
            <p className={s.lede}>
              {total.toLocaleString('en')} job posts from “Ask HN: Who is
              hiring?” since {monthLabel(trends.firstMonth)}, each read by AI
              for its role, pay, place and skills. Updated hourly.
            </p>
          </header>
          {latest && (
            <section className={s.section} aria-labelledby="latest">
              <Heading level={2} size="section" id="latest">
                {monthLabel(latest.month)}
              </Heading>
              <div className={s.stats}>
                <StatTile
                  label="Job posts"
                  value={latest.posts}
                  {...(yearAgo && yearAgo.posts > 0
                    ? {
                        delta: {
                          value: latest.posts / yearAgo.posts - 1,
                          label: `vs ${monthLabel(yearAgo.month)}`,
                        },
                      }
                    : {})}
                  trend={complete.slice(-12).map((m) => m.posts)}
                />
                <StatTile label="Companies hiring" value={latest.companies} />
                {latest.seekers !== null && (
                  <StatTile
                    label="People seeking work"
                    value={latest.seekers}
                    note={perJobText(
                      latest.seekers / Math.max(latest.posts, 1)
                    )}
                  />
                )}
                <StatTile
                  label="Remote"
                  value={percent(remoteShare(latest))}
                  note={`${percent(
                    stated(latest.remote) > 0
                      ? latest.remote.anywhere / stated(latest.remote)
                      : 0
                  )} from anywhere`}
                />
                <StatTile
                  label="State pay"
                  value={percent(latest.payStated / Math.max(latest.posts, 1))}
                  {...(latest.payMedian !== null
                    ? { note: `median ${usd(latest.payMedian)} a year` }
                    : {})}
                />
                <StatTile
                  label="Sponsor visas"
                  value={percent(latest.visa / Math.max(latest.posts, 1))}
                />
              </div>
              <SoFar trends={trends} />
            </section>
          )}
          <section className={s.section} aria-labelledby="posts">
            <Heading level={2} size="section" id="posts">
              Posts each month
            </Heading>
            <TimeSeriesChart
              title="Job posts and people seeking work"
              summary="Job posts in each month’s “Who is hiring?” thread, and posts in its “Who wants to be hired?” thread."
              data={complete.map((m) => ({
                date: `${m.month}-01`,
                values: {
                  posts: m.posts,
                  ...(m.seekers !== null ? { seekers: m.seekers } : {}),
                },
              }))}
              series={[
                { key: 'posts', label: 'Job posts' },
                { key: 'seekers', label: 'People seeking work', mark: 'line' },
              ]}
              formatDate={monthOfDate}
            />
            {trends.gaps.length > 0 && (
              <p className={s.note}>
                No thread imported for {trends.gaps.map(monthLabel).join(', ')}.
              </p>
            )}
          </section>
          <section className={s.section} aria-labelledby="where">
            <Heading level={2} size="section" id="where">
              Where the work is
            </Heading>
            <LineChart
              title="Share of posts by where the work is"
              summary="Of posts that say where the work is, the share on-site, hybrid, remote within a region and remote from anywhere, each month."
              labels={complete.map((m) => monthLabel(m.month))}
              series={(['onsite', 'hybrid', 'region', 'anywhere'] as const).map(
                (k) => ({
                  name: {
                    onsite: 'On-site',
                    hybrid: 'Hybrid',
                    region: 'Remote, in a region',
                    anywhere: 'Remote, anywhere',
                  }[k],
                  values: complete.map((m) =>
                    Math.round(
                      (m.remote[k] / Math.max(stated(m.remote), 1)) * 100
                    )
                  ),
                })
              )}
              formatValue={(v) => `${v}%`}
            />
            <p className={s.note}>
              “Remote” usually comes with a region: US-only, Europe, a time
              zone. Only posts that say anyone may apply count as anywhere.
            </p>
          </section>
          <Skills trends={trends} skillHref={links.skill} />
          <Supply trends={trends} skillHref={links.skill} />
          <div className={s.pair}>
            <PayByLevel trends={trends} />
            <Places trends={trends} />
          </div>
          <Method />
        </div>
      </Container>
    </Section>
  );
}
