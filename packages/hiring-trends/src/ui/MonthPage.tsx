import {
  BarList,
  BreadcrumbItem,
  Breadcrumbs,
  Button,
  Container,
  Heading,
  Section,
  StatTile,
} from '@jsonresume/ui';
import type { HiringMonth, MonthTrend } from '@repo/api';
import {
  againstUsual,
  monthLabel,
  percent,
  percentValue,
  stated,
  usd,
} from './format';
import * as s from './trends.css';

export interface MonthLinks {
  board: string;
  trends: string;
  skill: (key: string) => string;
  month: (month: string) => string;
  company: (slug: string) => string;
}

const MONTHS =
  'January February March April May June July August September October November December'.split(
    ' '
  );
/** "2026-12" → "December 2026". */
export const monthName = (month: string) =>
  `${MONTHS[Number(month.slice(5, 7)) - 1] ?? ''} ${month.slice(0, 4)}`;

const remoteShare = (m: MonthTrend) =>
  stated(m.remote) > 0
    ? (m.remote.region + m.remote.anywhere) / stated(m.remote)
    : 0;

const pct = (share: number) => Math.round(share * 1000) / 10;

/** "237 in Nov 2026", for a figure the month before. */
const against = (before: number | undefined, month: string | undefined) =>
  before === undefined || !month
    ? undefined
    : `${before} in ${monthLabel(month)}`;

/**
 * /jobs/trends/months/:month: one month's "Who is hiring?" thread against
 * the month before, its skills and companies. The newest leads to the
 * board: most who searched for the thread (13 of 24 sessions a week) left
 * within 16s, with only the raw HN thread on to the jobs (2026-12-13).
 */
export function MonthPage({
  month: m,
  links,
}: {
  month: HiringMonth;
  links: MonthLinks;
}) {
  const { figures: f, previous: p } = m;
  const name = monthName(m.month);
  const live = m.day !== null;
  return (
    <Section spacing="lg">
      <Container size="wide">
        <Breadcrumbs className={s.crumbs}>
          <BreadcrumbItem href={links.board}>Jobs</BreadcrumbItem>
          <BreadcrumbItem href={links.trends}>Trends</BreadcrumbItem>
          <BreadcrumbItem current>{monthLabel(m.month)}</BreadcrumbItem>
        </Breadcrumbs>
        <div className={s.page}>
          <header className={s.header}>
            <Heading level={1} size="title">
              Hacker News “Who is hiring?”, {name}
            </Heading>
            <p className={s.lede}>
              {f.posts} job posts from {f.companies} companies
              {live
                ? `, ${m.day} ${
                    m.day === 1 ? 'day' : 'days'
                  } into the thread (it is still taking posts)${
                    m.pace === null
                      ? ''
                      : `; the six months before had ${m.pace} on average by the same day`
                  }`
                : ''}
              .{' '}
              {f.seekers !== null &&
                `${f.seekers} people posted in “Who wants to be hired?”${
                  m.seekersPace ? `, ${againstUsual(m.seekersPace)}` : ''
                }. `}
              {m.hiringThread && (
                <a href={m.hiringThread} rel="noopener">
                  Read the thread on Hacker News
                </a>
              )}
              {m.hiringThread && m.seekersThread && ' or '}
              {m.seekersThread && (
                <a href={m.seekersThread} rel="noopener">
                  the people looking for work
                </a>
              )}
              {(m.hiringThread || m.seekersThread) && '.'}
            </p>
            {m.newer === null && (
              <div className={s.actions}>
                <Button asChild variant="primary">
                  <a href={links.board}>Browse the jobs</a>
                </Button>
                <span className={s.actionNote}>
                  Every open post, filtered by remote, pay, skill or country.
                </span>
              </div>
            )}
          </header>
          <div className={s.stats}>
            <StatTile
              label="Job posts"
              value={String(f.posts)}
              note={live ? undefined : against(p?.posts, p?.month)}
            />
            <StatTile
              label="Companies"
              value={String(f.companies)}
              note={
                f.newCompanies === null
                  ? undefined
                  : `${f.newCompanies} posting for the first time`
              }
            />
            <StatTile
              label="Remote"
              value={percent(remoteShare(f))}
              note="of posts that say where the work is"
            />
            {f.payMedian !== null && (
              <StatTile
                label="Median stated pay"
                value={usd(f.payMedian)}
                note={`${f.payStated} posts state pay`}
              />
            )}
          </div>
          <BarList
            title={`Skills asked for in ${name}`}
            items={m.skills.map((k) => ({
              label: k.name,
              value: pct(k.share),
              ...(k.before !== null && p
                ? { detail: `${percent(k.before)} in ${monthLabel(p.month)}` }
                : {}),
              ...(k.tracked ? { href: links.skill(k.key) } : {}),
            }))}
            formatValue={percentValue}
            valueLabel="Of posts"
            itemLabel="Skill"
            limit={m.skills.length}
            emptyLabel="No posts read yet."
          />
          <section className={s.section} aria-labelledby="companies">
            <Heading level={2} size="section" id="companies">
              {f.companies} companies hiring in {name}
            </Heading>
            <ul className={s.chips}>
              {m.companies.map((c) => (
                <li key={c.name}>
                  {c.slug ? (
                    <a href={links.company(c.slug)}>{c.name}</a>
                  ) : (
                    c.name
                  )}
                  {c.posts > 1 ? ` (${c.posts})` : ''}
                </li>
              ))}
            </ul>
          </section>
          <p className={s.note}>
            {m.older && (
              <a href={links.month(m.older)}>← {monthName(m.older)}</a>
            )}
            {m.older && m.newer && ' · '}
            {m.newer && (
              <a href={links.month(m.newer)}>{monthName(m.newer)} →</a>
            )}
            {' · '}
            Each post is read by AI for its company, place, pay and skills; a
            company named the same way in several posts is one company. Pay is
            the middle of each stated range, in annual USD.{' '}
            <a href={links.trends}>All trends</a> ·{' '}
            <a href={links.board}>Open jobs</a>.
          </p>
        </div>
      </Container>
    </Section>
  );
}
