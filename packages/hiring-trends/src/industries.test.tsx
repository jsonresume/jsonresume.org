// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { industries } from './industries';
import { industryCardHtml } from './industryCard';
import { industryKeyOf, industryTrend } from './industryTrend';
import { hiringTrends } from './overview';
import type { TrendPost } from './post';
import { Industries } from './ui/Industries';
import { IndustryPage } from './ui/IndustryPage';

afterEach(cleanup);

let id = 0;
const post = (month: string, over: Partial<TrendPost> = {}): TrendPost => ({
  id: ++id,
  month,
  day: 0,
  company: `Co ${id}`,
  remote: 'onsite',
  seniority: 'senior',
  salaryMin: null,
  salaryMax: null,
  visa: 'unspecified',
  countryCode: 'US',
  skills: [],
  ...over,
});
const many = (n: number, month: string, over: Partial<TrendPost> = {}) =>
  Array.from({ length: n }, () => post(month, over));

const ai = { sectors: ['ai_ml' as const], skills: ['python', 'pytorch'] };
const both = { sectors: ['ai_ml' as const, 'healthcare' as const] };

describe('industries', () => {
  const posts = [
    // September: no facts read yet, so it isn't counted.
    ...many(40, '2026-09', { sectors: undefined }),
    ...many(20, '2026-10', {
      ...ai,
      remote: 'remote_global',
      salaryMin: 150_000,
      salaryMax: 170_000,
    }),
    ...many(10, '2026-10', { ...both, remote: 'onsite' }),
    ...many(5, '2026-11', { sectors: ['fintech'], remote: 'hybrid' }),
    ...many(3, '2026-11', { sectors: ['gaming'] }),
    // Says nothing about the company: not in the base.
    ...many(2, '2026-11', { sectors: [] }),
  ];
  const read = industries(posts, ['2026-09', '2026-10', '2026-11'], (k) =>
    ['python'].includes(k)
  );

  it('counts only months read for it, of posts that say', () => {
    expect(read?.from).toBe('2026-10');
    expect(read?.to).toBe('2026-11');
    expect(read?.posts).toBe(38);
  });

  it('gives each industry its share, remote share, pay and skills', () => {
    const [first, second, third] = read?.industries ?? [];
    expect(first).toMatchObject({
      key: 'ai_ml',
      name: 'AI and machine learning',
      posts: 30,
      share: 30 / 38,
      remote: 20 / 30,
      payMedian: 160_000,
    });
    expect(first?.skills.slice(0, 2)).toEqual([
      { key: 'python', name: 'Python', tracked: true },
      { key: 'pytorch', name: 'PyTorch', tracked: false },
    ]);
    expect(second).toMatchObject({ key: 'healthcare', posts: 10, remote: 0 });
    expect(second?.payMedian).toBeNull();
    expect(third).toMatchObject({ key: 'fintech', posts: 5 });
    // Under five posts: left out.
    expect(read?.industries.map((i) => i.key)).not.toContain('gaming');
  });

  it('is null until a month has been read', () => {
    expect(
      industries(
        many(10, '2026-09', { sectors: undefined }),
        ['2026-09'],
        () => false
      )
    ).toBeNull();
  });
});

describe('Industries section', () => {
  it('names the biggest industries and the most and least remote', () => {
    const months = ['2026-10', '2026-11', '2026-12'];
    const posts = months.flatMap((m) => [
      ...many(20, m, { sectors: ['developer_tools'], remote: 'remote_global' }),
      ...many(20, m, { sectors: ['hardware_robotics'], remote: 'onsite' }),
    ]);
    render(
      <Industries
        trends={hiringTrends(posts, 5, new Date())}
        industryHref={(k) => `/i/${k}`}
      />
    );
    expect(
      screen.getByRole('heading', { name: 'Who’s hiring, by industry' })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Of the 80 posts from Oct 2026 to Nov 2026 .* Developer tools, 50%; Hardware and robotics, 50%\. Most remote: Developer tools, 100% .* Least: Hardware and robotics, 0%\./
      )
    ).toBeInTheDocument();
  });

  it('shows nothing before any month is read', () => {
    const { container } = render(
      <Industries
        trends={hiringTrends(many(30, '2026-10'), 5, new Date())}
        industryHref={(k) => `/i/${k}`}
      />
    );
    expect(container).toBeEmptyDOMElement();
  });
});

describe('industryTrend', () => {
  const months = ['2026-09', '2026-10', '2026-11', '2026-12'];
  const posts = [
    ...many(30, '2026-09', { sectors: undefined, skills: ['rust'] }),
    ...months.slice(1).flatMap((m) => [
      ...many(10, m, {
        sectors: ['fintech'],
        stage: 'early',
        skills: ['go', 'postgresql'],
        remote: 'remote_global',
        salaryMin: 200_000,
        salaryMax: 200_000,
        company: 'Ledger Co',
      }),
      ...many(30, m, {
        sectors: ['ai_ml'],
        skills: ['python'],
        salaryMin: 100_000,
        salaryMax: 100_000,
      }),
    ]),
  ];
  const all = hiringTrends(posts, 5, new Date());
  const trend = industryTrend(
    posts,
    'fintech',
    all.months,
    ['2026-09', '2026-10', '2026-11'],
    (k) => k === 'go'
  );

  it('describes the read months of the window', () => {
    expect(trend).toMatchObject({
      key: 'fintech',
      name: 'Fintech',
      from: '2026-10',
      to: '2026-11',
      posts: 20,
      share: 0.25,
    });
    expect(trend?.remote.anywhere).toBe(20);
    expect(trend?.pay?.median).toBe(200_000);
    expect(trend?.allPay?.median).toBe(100_000);
    expect(trend?.stages.find((x) => x.stage === 'early')?.posts).toBe(20);
    expect(trend?.companies).toEqual([{ name: 'Ledger Co', posts: 20 }]);
  });

  it('weighs each skill against every post', () => {
    expect(trend?.skills[0]).toMatchObject({
      key: 'go',
      share: 1,
      overall: 0.25,
      tracked: true,
    });
  });

  it('charts only months read, the newest marked in progress', () => {
    expect(trend?.months.map((m) => [m.month, m.complete])).toEqual([
      ['2026-10', true],
      ['2026-11', true],
      ['2026-12', false],
    ]);
  });

  it('draws a card: skills in words until three months are read', () => {
    if (!trend) throw new Error('no trend');
    const html = industryCardHtml(
      { ...trend, name: 'Fin<tech>' },
      '/jobs/trends/industries/fintech'
    );
    expect(html).toContain('Fin&lt;tech&gt; jobs on Hacker News');
    expect(html).toContain('<b>25%</b><span>of job posts</span>');
    expect(html).toContain('<b>100%</b><span>remote</span>');
    expect(html).toContain('$100k across all posts');
    expect(html).toContain('Asks most for Go, PostgreSQL');
    expect(html).not.toContain('<svg');
    const charted = industryCardHtml(
      {
        ...trend,
        months: ['2026-08', '2026-09', '2026-10'].map((month) => ({
          month,
          posts: 10,
          share: 0.2,
          complete: true,
        })),
      },
      '/x'
    );
    expect(charted).toContain('<polyline');
    expect(charted).toContain('August 2026 to October 2026');
  });

  it('renders a page with its skills linked when they have one', () => {
    if (!trend) throw new Error('no trend');
    render(
      <IndustryPage
        trend={trend}
        links={{
          board: '/jobs',
          trends: '/t',
          skill: (k) => `/t/${k}`,
          jobs: (k) => `/jobs?industry=${k}`,
        }}
      />
    );
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Fintech jobs on Hacker News',
      })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go' })).toHaveAttribute(
      'href',
      '/t/go'
    );
    expect(screen.getByText('Series A–B')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'See their open jobs' })
    ).toHaveAttribute('href', '/jobs?industry=fintech');
  });
});

describe('industryKeyOf', () => {
  it('reads slugs, keys, names and unique starts', () => {
    expect(industryKeyOf('developer-tools')).toBe('developer_tools');
    expect(industryKeyOf('ai_ml')).toBe('ai_ml');
    expect(industryKeyOf('Fintech')).toBe('fintech');
    expect(industryKeyOf('AI')).toBe('ai_ml');
    expect(industryKeyOf('crypto')).toBe('crypto_web3');
    expect(industryKeyOf('Games')).toBe('gaming');
    expect(industryKeyOf('constructor')).toBeUndefined();
    expect(industryKeyOf('e')).toBeUndefined();
  });
});
