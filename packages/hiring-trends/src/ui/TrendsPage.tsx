import {
  BreadcrumbItem,
  Breadcrumbs,
  Button,
  Container,
  Heading,
  LineChart,
  Section,
  StatTile,
  TimeSeriesChart,
} from '@jsonresume/ui';
import type { HiringTrends, MonthTrend } from '@repo/api';
import { addMonths } from '../post';
import { trendsSummary } from '../summary';
import { monthLabel, monthOfDate, percent, stated, usd } from './format';
import { Industries } from './Industries';
import { MentionsSince } from './MentionsSince';
import { Reach } from './Reach';
import { History, PostsChart, WhereChart } from './MonthCharts';
import { perJobText, Supply } from './Supply';
import { Method, Places, PayByLevel, Skills } from './TrendSections';
import { SeekersSince } from './SeekersSince';
import { MonthLinks, SoFar } from './SoFar';
import * as s from './trends.css';

export interface TrendLinks {
  board: string;
  skill: (key: string) => string;
  /** An industry's page, by its sector key. */
  industry: (key: string) => string;
  /** A country's page, by its ISO code. */
  country: (code: string) => string;
  /** A month's thread, "2026-12": each month read in full has a page. */
  month?: (month: string) => string;
}

const remoteShare = (m: MonthTrend) =>
  stated(m.remote) > 0
    ? (m.remote.region + m.remote.anywhere) / stated(m.remote)
    : 0;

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
  const summary = trendsSummary(trends);
  const paged = new Set(trends.countries ?? []);
  const countryHref = (code: string) =>
    paged.has(code) ? links.country(code) : undefined;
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
            {summary.length > 0 && (
              <p className={s.summary}>{summary.join(' ')}</p>
            )}
            <div className={s.actions}>
              <Button asChild variant="primary">
                <a href={links.board}>Browse the jobs</a>
              </Button>
              <span className={s.actionNote}>
                Every open post, filtered by remote, pay, skill or country.
              </span>
            </div>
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
              {links.month && (
                <MonthLinks months={trends.months} href={links.month} />
              )}
            </section>
          )}
          <PostsChart complete={complete} gaps={trends.gaps} />
          <WhereChart complete={complete} />
          <Skills trends={trends} skillHref={links.skill} />
          <Supply trends={trends} skillHref={links.skill} />
          <Industries trends={trends} industryHref={links.industry} />
          <Reach
            trends={trends}
            boardHref={(code) => `${links.board}?in=${code}`}
            countryHref={countryHref}
          />
          <div className={s.pair}>
            <PayByLevel trends={trends} />
            <Places trends={trends} countryHref={countryHref} />
          </div>
          <History trends={trends} />
          <MentionsSince trends={trends} skillHref={links.skill} />
          <SeekersSince trends={trends} skillHref={links.skill} />
          <Method />
        </div>
      </Container>
    </Section>
  );
}
