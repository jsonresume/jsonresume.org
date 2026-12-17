// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { hiringTrends } from '../overview';
import type { TrendPost } from '../post';
import { skillTrend } from '../skillTrend';
import { SeekersSince } from './SeekersSince';
import { skillMentionYears } from '../mentionYears';
import { MentionYears } from './MentionYears';
import { SeekerYears } from './SeekerYears';
import { SkillPage } from './SkillPage';
import { History } from './MonthCharts';
import { TrendsPage } from './TrendsPage';

afterEach(cleanup);

let id = 0;
const months = [
  '2025-10',
  '2025-11',
  '2025-12',
  '2026-10',
  '2026-11',
  '2026-12',
];
const posts: TrendPost[] = months.flatMap((month) =>
  Array.from({ length: 30 }, (_, i) => ({
    id: ++id,
    month,
    day: i % 10,
    company: `Company ${i}`,
    remote:
      i % 3 === 0 ? 'remote_global' : i % 3 === 1 ? 'remote_region' : 'onsite',
    seniority: 'senior',
    salaryMin: 120_000 + i * 1000,
    salaryMax: 160_000 + i * 1000,
    visa: i % 10 === 0 ? 'yes' : 'no',
    countryCode: i % 2 ? 'US' : 'DE',
    skills: month.startsWith('2026') ? ['rust', 'postgresql'] : ['postgresql'],
  }))
);
const trends = hiringTrends(posts, 5, new Date('2026-12-06'));
const links = {
  board: '/jobs',
  skill: (k: string) => `/jobs/trends/${k}`,
  industry: (k: string) => `/jobs/trends/industries/${k}`,
  country: (c: string) => `/jobs/trends/countries/${c}`,
};

describe('TrendsPage', () => {
  it('leads with the last complete month and says how the newest compares', () => {
    render(<TrendsPage trends={trends} links={links} />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Hiring on Hacker News' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Nov 2026' })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Dec 2026 so far: 30 posts in 5 days/)
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Browse the jobs' })
    ).toHaveAttribute('href', '/jobs');
    expect(screen.getAllByRole('link', { name: /Rust/ })[0]).toHaveAttribute(
      'href',
      '/jobs/trends/rust'
    );
    expect(
      screen.getByRole('heading', { name: 'How this is made' })
    ).toBeInTheDocument();
  });
});

describe('SkillPage', () => {
  it('shows the skill against the market, and links to its open jobs', () => {
    const rust = skillTrend(posts, 'rust', 5, 12);
    if (!rust) throw new Error('rust should have a page');
    render(
      <SkillPage
        trend={rust}
        links={{
          ...links,
          trends: '/jobs/trends',
          jobs: (name) => `/jobs?q=${name}`,
        }}
      />
    );
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Rust jobs on Hacker News',
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'See the open jobs' })
    ).toHaveAttribute('href', '/jobs?q=Rust');
    expect(screen.getByText('12')).toBeInTheDocument();
  });

  it('shows the skill among people seeking work, year by year', () => {
    // 2016 has too few seekers to chart; the rest list Rust more each year.
    const seekers = [2014, 2015, 2016, 2017, 2018].flatMap((year) =>
      Array.from({ length: year === 2016 ? 50 : 400 }, (_, i) => ({
        month: `${year}-06`,
        day: 0,
        skills: i < (year - 2013) * 20 ? ['rust'] : ['go'],
        remote: 'yes',
        relocate: 'no',
        country: null,
      }))
    );
    const rust = skillTrend(posts, 'rust', 5, 12, seekers);
    if (!rust) throw new Error('rust should have a page');
    expect(rust.seekerYears.map((y) => [y.year, y.share])).toEqual([
      ['2014', 0.05],
      ['2015', 0.1],
      ['2017', 0.2],
      ['2018', 0.25],
    ]);
    render(<SeekerYears trend={rust} />);
    expect(
      screen.getByRole('heading', { name: 'People seeking work since 2014' })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/In 2014, 5% of the people posting/)
    ).toHaveTextContent('listed Rust; in 2018, 25%.');
  });

  it('shows the skill named in job posts since 2011, with its peak', () => {
    const year = (y: string, posts: number, rust: number) => ({
      year: y,
      posts,
      skills: new Map([['rust', rust]]),
    });
    const mentions = [
      year('2011', 1000, 10),
      year('2012', 200, 50),
      year('2013', 1000, 80),
      year('2014', 1000, 30),
      year('2026', 1000, 60),
    ];
    const rust = skillTrend(posts, 'rust', 5, 12, [], [], () => true, mentions);
    // 2012 has too few posts to chart.
    expect(rust?.mentionYears?.map((y) => [y.year, y.share])).toEqual([
      ['2011', 0.01],
      ['2013', 0.08],
      ['2014', 0.03],
      ['2026', 0.06],
    ]);
    if (!rust) throw new Error('rust should have a page');
    render(<MentionYears trend={rust} />);
    expect(
      screen.getByRole('heading', { name: 'In job posts since 2011' })
    ).toBeInTheDocument();
    expect(screen.getByText(/posts named Rust/)).toHaveTextContent(
      'In 2011, 1% of “Who is hiring?” posts named Rust; in 2026 so far, 6%. It peaked in 2013, at 8%.'
    );
    // A skill too new to show at first: when it reached 1% instead.
    cleanup();
    const newer = mentions.map((y) =>
      y.year === '2011' ? { ...y, skills: new Map([['rust', 2]]) } : y
    );
    const late = skillTrend(posts, 'rust', 5, 12, [], [], () => true, newer);
    if (!late) throw new Error('rust should have a page');
    render(<MentionYears trend={late} />);
    expect(screen.getByText(/posts named Rust/)).toHaveTextContent(
      'Fewer than 1% of “Who is hiring?” posts named Rust until 2013; in 2026 so far, 6%.'
    );
    // A skill the keywords don't cover shows nothing rather than zeroes.
    expect(skillMentionYears(mentions, 'cobol')).toEqual([]);
    expect(skillMentionYears(mentions, 'go')).toHaveLength(4);
  });
});

describe('History', () => {
  it('starts when both series exist, and names the first thread', () => {
    const history = Array.from({ length: 48 }, (_, i) => {
      const year = 2012 + Math.floor(i / 12);
      const month = `${year}-${String((i % 12) + 1).padStart(2, '0')}`;
      return { month, jobs: 300 + i, seekers: year >= 2014 ? 50 : null };
    });
    render(<History trends={{ ...trends, history }} />);
    expect(
      screen.getByRole('heading', { name: 'Since Jan 2014' })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/goes back to Jan 2012, with 300 posts/)
    ).toBeInTheDocument();
  });
});

describe('SeekersSince', () => {
  it('shows where seekers will work and the skills they list more and less', () => {
    // 2014: half won't work remotely and list jQuery; 2026: none, and React.
    const year = (y: number, onsite: boolean, skill: string) =>
      Array.from({ length: 400 }, (_, i) => ({
        month: `${y}-06`,
        day: 0,
        skills: [skill],
        remote: onsite && i % 2 === 0 ? 'no' : 'yes',
        relocate: i % 4 === 0 ? 'yes' : 'no',
        country: i % 2 === 0 ? 'US' : 'DE',
      }));
    const seekers = [
      ...year(2014, true, 'jquery'),
      ...year(2020, false, 'react'),
      ...year(2026, false, 'react'),
    ];
    const since = hiringTrends(posts, 5, new Date(0), seekers).seekersSince;
    if (!since) throw new Error('seekers since 2014 should be shown');
    expect(since.years.map((y) => [y.year, y.onsiteOnly, y.relocate])).toEqual([
      ['2014', 0.5, 0.25],
      ['2020', 0, 0.25],
      ['2026', 0, 0.25],
    ]);
    expect(since.rising.map((s) => [s.key, s.from, s.to])).toEqual([
      ['react', 0, 1],
    ]);
    expect(since.falling.map((s) => s.key)).toEqual(['jquery']);
    render(
      <SeekersSince
        trends={{ ...trends, seekersSince: since }}
        skillHref={(key) => `/jobs/trends/${key}`}
      />
    );
    expect(
      screen.getByRole('heading', { name: 'People seeking work since 2014' })
    ).toBeInTheDocument();
    expect(screen.getByText(/would not work remotely/)).toHaveTextContent(
      'In 2014, 50% of the people posting'
    );
    expect(screen.getByText('+100 pts')).toBeInTheDocument();
  });
});
