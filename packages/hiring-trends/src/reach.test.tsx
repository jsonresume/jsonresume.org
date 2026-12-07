// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { hiringTrends } from './overview';
import type { TrendPost } from './post';
import { countryReach } from './reach';
import { openIn } from './regions';
import type { SeekerPost } from './supply';
import { Reach } from './ui/Reach';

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
const seeker = (month: string, country: string | null): SeekerPost => ({
  month,
  day: 0,
  skills: [],
  remote: 'yes',
  relocate: 'no',
  country,
});

describe('openIn', () => {
  it('places countries, codes and regions as posts write them', () => {
    expect(openIn(['US'], 'US')).toBe(true);
    expect(openIn(['United States'], 'US')).toBe(true);
    expect(openIn(['CA'], 'CA')).toBe(true);
    expect(openIn(['UK'], 'GB')).toBe(true);
    expect(openIn(['Europe'], 'DE')).toBe(true);
    expect(openIn(['EU'], 'GB')).toBe(false);
    expect(openIn(['Europe'], 'GB')).toBe(true);
    expect(openIn(['LATAM'], 'BR')).toBe(true);
    expect(openIn(['North America'], 'BR')).toBe(false);
    expect(openIn(['APAC'], 'IN')).toBe(true);
    expect(openIn(['Worldwide'], 'PK')).toBe(true);
    expect(openIn(['non-US'], 'US')).toBe(false);
    expect(openIn(['non-US'], 'IN')).toBe(true);
    // Time zones and cities place no one.
    expect(openIn(['GMT-8 to GMT+2'], 'US')).toBe(false);
    expect(openIn([], 'US')).toBe(false);
  });
});

describe('countryReach', () => {
  const posts = [
    ...many(10, '2026-10'),
    ...many(2, '2026-10', { countryCode: 'IN' }),
    ...many(3, '2026-10', {
      countryCode: 'US',
      remote: 'remote_region',
      remoteRegions: ['US', 'Canada'],
    }),
    ...many(4, '2026-10', {
      countryCode: null,
      remote: 'remote_region',
      remoteRegions: ['APAC'],
    }),
    ...many(5, '2026-10', { countryCode: null, remote: 'remote_global' }),
  ];
  const seekers = [
    ...Array.from({ length: 30 }, () => seeker('2026-10', 'IN')),
    ...Array.from({ length: 25 }, () => seeker('2026-10', 'US')),
    ...Array.from({ length: 5 }, () => seeker('2026-10', 'NZ')),
    seeker('2026-10', null),
  ];

  it('counts posts based there, open to the region, and anywhere, once each', () => {
    expect(countryReach(posts, seekers)).toEqual([
      { code: 'IN', seekers: 30, local: 2, remote: 4, anywhere: 5, open: 11 },
      { code: 'US', seekers: 25, local: 13, remote: 0, anywhere: 5, open: 18 },
    ]);
  });

  it('says where the people are against what is open to them', () => {
    const months = ['2026-09', '2026-10', '2026-11', '2026-12'];
    const all = months.flatMap((m) =>
      posts.map((p) => ({ ...p, id: ++id, month: m }))
    );
    const asking = months.flatMap((m) =>
      seekers.map((s) => ({ ...s, month: m }))
    );
    render(
      <Reach
        trends={hiringTrends(all, 5, new Date(), asking)}
        boardHref={(code) => `/jobs?in=${code}`}
        countryHref={(code) =>
          code === 'IN' ? '/jobs/trends/countries/india' : undefined
        }
      />
    );
    expect(
      screen.getByText(
        /someone seeking work in the US could apply to 54 of the 72 job posts, 39 of them based there\. In India, where 90 people .* 33 were open to them, and 6 based there; 15 of those were open anywhere\./
      )
    ).toBeInTheDocument();
    // Posts link to the board's jobs open to people there; people, to
    // the country's page when it has one.
    expect(
      screen
        .getAllByRole('link', { name: 'India' })
        .map((a) => a.getAttribute('href'))
    ).toEqual(['/jobs?in=IN', '/jobs/trends/countries/india']);
    expect(screen.getAllByRole('link', { name: 'United States' })).toHaveLength(
      1
    );
  });
});
