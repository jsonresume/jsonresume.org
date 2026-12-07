// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { countryCodeFor, countryPages, countrySlug } from './countries';
import { countryTrend } from './countryTrend';
import { countryCardHtml } from './countryCard';
import { hiringTrends } from './overview';
import { monthRange, type TrendPost } from './post';
import type { SeekerPost } from './supply';
import { CountryPage } from './ui/CountryPage';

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
const seekers = (
  n: number,
  month: string,
  country: string | null,
  over: Partial<SeekerPost> = {}
): SeekerPost[] =>
  Array.from({ length: n }, () => ({
    month,
    day: 0,
    skills: ['python', 'react'],
    remote: 'yes',
    relocate: 'no',
    country,
    ...over,
  }));

const months = ['2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
const posts = months.flatMap((m) => [
  ...many(10, m, { skills: ['go'] }),
  ...many(2, m, { countryCode: 'IN', company: 'Bangalore Labs' }),
  ...many(3, m, {
    countryCode: null,
    remote: 'remote_region',
    remoteRegions: ['APAC'],
    skills: ['python'],
    salaryMin: 100_000,
    salaryMax: 140_000,
  }),
  ...many(5, m, {
    countryCode: null,
    remote: 'remote_global',
    skills: ['python', 'react', 'ai'],
    salaryMin: 150_000,
    salaryMax: null,
  }),
  ...many(16, m, { countryCode: 'DE' }),
]);
const asking = months.flatMap((m) => [
  ...seekers(8, m, 'IN', { relocate: 'yes' }),
  ...seekers(2, m, 'IN', { relocate: 'unspecified' }),
  ...seekers(5, m, 'US'),
  ...seekers(3, m, 'NZ'),
]);
const trends = hiringTrends(posts, 5, new Date('2026-12-06'), asking);
const window = monthRange(trends.window.from, trends.window.to);

describe('countryPages', () => {
  it('pages countries with 20 people seeking work or 15 posts based there', () => {
    // IN: 30 seekers over Sep–Nov; US: 30 posts based there; DE: 48
    // posts; NZ: 9 seekers.
    expect(trends.countries).toEqual(['IN', 'US', 'DE']);
  });

  it('finds a country by slug, code, name or alias, among those paged', () => {
    const pages = countryPages(posts, asking);
    expect(countrySlug('GB')).toBe('united-kingdom');
    expect(countrySlug('TR')).toBe('turkiye');
    expect(countryCodeFor('india', pages)).toBe('IN');
    expect(countryCodeFor('in', pages)).toBe('IN');
    expect(countryCodeFor('USA', pages)).toBe('US');
    expect(countryCodeFor('Germany', pages)).toBe('DE');
    expect(countryCodeFor('new-zealand', pages)).toBeUndefined();
  });
});

describe('countryTrend', () => {
  const india = countryTrend(
    posts,
    asking,
    'IN',
    'India',
    trends.months,
    window,
    (k) => k === 'python'
  );
  if (!india) throw new Error('India should have a trend');

  it('counts the posts open to someone there, each one way', () => {
    // Per month: 2 based there, 3 APAC, 5 anywhere; three months.
    expect(india).toMatchObject({
      from: '2026-09',
      to: '2026-11',
      posts: 108,
      local: 6,
      remote: 9,
      anywhere: 15,
      open: 30,
      seekers: 30,
      // 24 said yes, 6 didn't say.
      wouldRelocate: 1,
    });
    expect(india.months.find((m) => m.month === '2026-12')).toEqual({
      month: '2026-12',
      open: 10,
      local: 2,
      seekers: 10,
      complete: false,
    });
  });

  it('compares the skills asked of them with the skills they offer', () => {
    expect(india.asked[0]).toEqual({
      key: 'python',
      name: 'Python',
      asked: 24 / 30,
      offered: 1,
      tracked: true,
    });
    expect(india.offered.map((s) => s.key)).toEqual(['python', 'react']);
    // "AI" is a kind of work, which people seeking work don't list.
    expect(india.asked.map((s) => s.key)).toEqual(['python', 'react']);
    expect(india.companies).toEqual([{ name: 'Bangalore Labs', posts: 6 }]);
    expect(india.remotePay).toMatchObject({ median: 150_000, n: 24 });
    expect(india.localPay).toBeNull();
  });

  it('renders the page with links to the board and skill pages', () => {
    render(
      <CountryPage
        trend={india}
        links={{
          board: '/jobs',
          trends: '/jobs/trends',
          jobs: (code) => `/jobs?in=${code}`,
          skill: (k) => `/jobs/trends/${k}`,
        }}
      />
    );
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Hacker News jobs open to people in India',
      })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /30 of the 108 .* 6 based there, 9 remote for its region and 15 remote from anywhere\. 30 people in India .*1\.0 for each post/
      )
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'See the open jobs they can apply to' })
    ).toHaveAttribute('href', '/jobs?in=IN');
    expect(screen.getAllByRole('link', { name: /Python/ })[0]).toHaveAttribute(
      'href',
      '/jobs/trends/python'
    );
    expect(
      screen.getByRole('heading', { name: 'Each month' })
    ).toBeInTheDocument();
  });
});

describe('countryCardHtml', () => {
  it('draws posts open to them against people seeking work', () => {
    const trend = countryTrend(
      posts,
      asking,
      'IN',
      'India',
      trends.months,
      window,
      () => true
    );
    if (!trend) throw new Error('India should have a trend');
    const html = countryCardHtml(trend, '/jobs/trends/countries/india');
    expect(html).toContain('Hacker News jobs open to people in India');
    expect(html).toContain('<b>30</b><span>job posts open to them</span>');
    expect(html).toContain('28% of 108, 6 based there');
    expect(html).toContain('100% would relocate');
    expect(html).toContain('<b>$150k</b><span>median stated pay</span>');
    // Four complete months: both lines charted.
    expect(html.match(/<polyline/g)).toHaveLength(2);
    expect(html).toContain('jsonresume.org/jobs/trends/countries/india');
  });
});
