// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { hiringTrends } from '../overview';
import type { TrendPost } from '../post';
import { skillTrend } from '../skillTrend';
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
const links = { board: '/jobs', skill: (k: string) => `/jobs/trends/${k}` };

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
