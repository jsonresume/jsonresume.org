// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { hiringMonth } from './hiringMonth';
import { monthCardHtml } from './monthCard';
import { hasMonthPage } from './slug';
import { hiringTrends } from './overview';
import type { TrendPost } from './post';
import type { SeekerPost } from './supply';
import { MonthPage } from './ui/MonthPage';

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

const posts = [
  ...many(8, '2026-10', { skills: ['go'] }),
  ...many(2, '2026-10', { skills: ['rust'] }),
  ...many(5, '2026-11', { skills: ['go'] }),
  ...many(5, '2026-11', { skills: ['rust', 'postgresql'] }),
  // Acme posted twice; Gone Inc's only post was deleted since.
  post('2026-11', { company: 'Acme, Inc.', skills: ['rust'] }),
  post('2026-11', { company: 'ACME', skills: ['go'] }),
  post('2026-11', { company: 'Gone Inc', removed: true }),
];
const overview = hiringTrends(posts, 40, new Date('2026-12-15'));
const tracked = (k: string) => k !== 'postgresql';
const names = new Map([['postgresql', 'PostgreSQL']]);

describe('hiringMonth', () => {
  it('gives the month against the one before, its skills and companies', () => {
    const m = hiringMonth(posts, overview, '2026-11', tracked, names);
    expect(m).toMatchObject({
      month: '2026-11',
      figures: { posts: 13 },
      previous: { month: '2026-10', posts: 10 },
      older: '2026-10',
      newer: null,
      day: null,
    });
    expect(m?.skills.map((k) => [k.key, k.posts, k.before])).toEqual([
      ['go', 6, 0.8],
      ['rust', 6, 0.2],
      ['postgresql', 5, 0],
    ]);
    expect(m?.skills[2]).toMatchObject({ name: 'PostgreSQL', tracked: false });
    expect(m?.companies[0]).toEqual({
      name: 'Acme, Inc.',
      posts: 2,
      slug: 'acme-inc',
    });
    expect(m?.companies.find((c) => c.name === 'Gone Inc')).toEqual({
      name: 'Gone Inc',
      posts: 1,
      slug: null,
    });
  });

  it('gives a month still taking posts the pace of the months before', () => {
    // Three days into November: October is the one complete month before.
    const early = hiringTrends(posts, 3, new Date('2026-11-04'));
    const m = hiringMonth(posts, early, '2026-11', tracked, names);
    expect(m).toMatchObject({ day: 3, pace: 10 });
    expect(hiringMonth(posts, overview, '2026-11', tracked, names)?.pace).toBe(
      null
    );
  });

  it('counts seekers by thread and against the usual by the same day', () => {
    const seeker = (month: string, day: number): SeekerPost => ({
      month,
      day,
      skills: [],
      remote: 'yes',
      relocate: 'no',
      country: null,
    });
    // October: 4 posts read in its first three days, 8 in all; November:
    // 6 so far. The threads counted 9 and 7 (some posts can't be read).
    const seekers = [
      ...[0, 0, 1, 2, 3, 5, 9, 20].map((d) => seeker('2026-10', d)),
      ...[0, 0, 1, 1, 2, 2].map((d) => seeker('2026-11', d)),
    ];
    const history = [
      { month: '2026-10', jobs: 10, seekers: 9 },
      { month: '2026-11', jobs: 13, seekers: 7 },
    ];
    const at = (asOfDay: number, now: string) =>
      hiringMonth(
        posts,
        hiringTrends(posts, asOfDay, new Date(now), seekers, history),
        '2026-11',
        tracked,
        names,
        seekers
      );
    expect(at(3, '2026-11-04')).toMatchObject({
      figures: { seekers: 7 },
      previous: { seekers: 9 },
      seekersPace: { now: 6, usual: 4 },
    });
    expect(at(40, '2026-12-15')?.seekersPace).toBeNull();
  });

  it('has none for a month not read, or not a month', () => {
    for (const month of ['2026-09', '2026-13', 'december'])
      expect(
        hiringMonth(posts, overview, month, tracked, names)
      ).toBeUndefined();
  });
});

describe('MonthPage', () => {
  it('shows the month, links its skills, companies and neighbours', () => {
    const m = hiringMonth(posts, overview, '2026-11', tracked, names);
    if (!m) throw new Error('no month');
    render(
      <MonthPage
        month={{
          ...m,
          hiringThread: 'https://news.ycombinator.com/item?id=1',
          seekersThread: null,
        }}
        links={{
          board: '/jobs',
          trends: '/jobs/trends',
          skill: (k) => `/jobs/trends/${k}`,
          month: (mm) => `/jobs/trends/months/${mm}`,
          company: (slug) => `/jobs/companies/${slug}`,
        }}
      />
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Hacker News “Who is hiring?”, November 2026'
    );
    expect(
      screen.getByRole('link', { name: 'Read the thread on Hacker News' })
    ).toHaveAttribute('href', 'https://news.ycombinator.com/item?id=1');
    expect(screen.getByRole('link', { name: 'Acme, Inc.' })).toHaveAttribute(
      'href',
      '/jobs/companies/acme-inc'
    );
    const companies = screen.getByRole('heading', { name: /companies hiring/ })
      .parentElement as HTMLElement;
    expect(within(companies).getByText('Gone Inc')).not.toHaveAttribute('href');
    expect(
      screen.getByRole('link', { name: '← October 2026' })
    ).toHaveAttribute('href', '/jobs/trends/months/2026-10');
    // The newest month: its posts are on the board.
    expect(
      screen.getByRole('link', { name: 'Browse the jobs' })
    ).toHaveAttribute('href', '/jobs');
  });

  it('leads only the newest month to the board', () => {
    const m = hiringMonth(posts, overview, '2026-10', tracked, names);
    if (!m) throw new Error('no month');
    expect(m.newer).toBe('2026-11');
    render(
      <MonthPage
        month={{ ...m, hiringThread: null, seekersThread: null }}
        links={{
          board: '/jobs',
          trends: '/jobs/trends',
          skill: (k) => k,
          month: (mm) => mm,
          company: (c) => c,
        }}
      />
    );
    expect(
      screen.queryByRole('link', { name: 'Browse the jobs' })
    ).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open jobs' })).toHaveAttribute(
      'href',
      '/jobs'
    );
  });
});

describe('monthCardHtml', () => {
  const page = (month: string) => {
    const m = hiringMonth(posts, overview, month, tracked, names);
    if (!m) throw new Error(`no ${month}`);
    return { ...m, hiringThread: null, seekersThread: null };
  };

  it('gives a complete month against the one before, and its skills', () => {
    const html = monthCardHtml(page('2026-11'), '/jobs/trends/months/2026-11');
    expect(html).toContain('HN “Who is hiring?”, November 2026');
    expect(html).toContain(
      '<b>13</b><span>job posts</span><i>+30% on October</i>'
    );
    expect(html).toContain('<b>12</b><span>companies hiring</span>');
    expect(html).toContain('Asked for most: Go, Rust, PostgreSQL');
    expect(html).toContain('jsonresume.org/jobs/trends/months/2026-11');
  });

  it('says how a month still taking posts compares by now', () => {
    const live = { ...page('2026-11'), day: 5, pace: 221 };
    expect(monthCardHtml(live, '/x')).toContain(
      '<i>5 days in; 221 usually by now</i>'
    );
  });

  it('says how seekers compare with the usual by now', () => {
    const live = {
      ...page('2026-11'),
      day: 5,
      figures: { ...page('2026-11').figures, seekers: 667 },
      seekersPace: { now: 646, usual: 446 },
    };
    expect(monthCardHtml(live, '/x')).toContain(
      '<b>667</b><span>people seeking work</span><i>45% more than usual by now</i>'
    );
    render(
      <MonthPage
        month={live}
        links={{
          board: '/jobs',
          trends: '/jobs/trends',
          skill: (k) => k,
          month: (mm) => mm,
          company: (c) => c,
        }}
      />
    );
    expect(
      screen.getByText(
        /667 people posted in “Who wants to be hired\?”, 45% more than usual by this day\./
      )
    ).toBeInTheDocument();
  });

  it('says how far into a month still taking posts it is', () => {
    const live = { ...page('2026-11'), day: 5 };
    expect(monthCardHtml(live, '/x')).toContain(
      '<b>13</b><span>job posts</span><i>5 days in, still open</i>'
    );
  });
});

describe('hasMonthPage', () => {
  it('is true for months read in full, up to now', () => {
    const now = new Date('2026-12-06T00:00:00Z');
    expect(hasMonthPage('2025-09', now)).toBe(true);
    expect(hasMonthPage('2026-12', now)).toBe(true);
    expect(hasMonthPage('2025-08', now)).toBe(false);
    expect(hasMonthPage('2027-01', now)).toBe(false);
  });
});
