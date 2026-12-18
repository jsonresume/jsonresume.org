import { RegistryProvider } from '@effect/atom-react';
import type { JobSummary } from '@repo/api';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { describeFilters, jobsFeed } from './feed';
import { FeedLink } from './FeedLink';
import { type FilterParams, noFilters, readFilters } from './filters';
import { useFilteredJobs } from './JobFilters';

const trackLeaving = vi.fn();
vi.mock('@repo/posthog/browser', () => ({
  track: vi.fn(),
  trackLeaving: (...args: unknown[]) => trackLeaving(...args),
}));

const job = (overrides: Partial<JobSummary> = {}): JobSummary => ({
  id: 1,
  title: 'Backend Engineer',
  company: 'Acme',
  location: 'Berlin, DE',
  remote: 'hybrid',
  remoteRegions: [],
  countryCode: 'DE',
  seniority: 'senior',
  employmentType: 'full_time',
  salary: null,
  salaryMin: null,
  salaryMax: null,
  skills: ['Go', 'PostgreSQL'],
  postedAt: '2026-12-01T15:00:00Z',
  months: 1,
  ...overrides,
});

const jobs = [
  job(),
  job({
    id: 2,
    title: 'Rust Engineer',
    company: 'Ferrous & <Co>',
    remote: 'remote_global',
    skills: ['Rust'],
    salaryMin: 150_000,
    salaryMax: 200_000,
    salary: '$150k-$200k',
    postedAt: '2026-12-03T09:00:00Z',
  }),
  job({
    id: 3,
    title: 'Designer',
    company: '',
    postedAt: '2026-12-02T09:00:00Z',
  }),
];

const none: FilterParams = {
  q: null,
  where: null,
  level: null,
  pay: null,
  in: null,
  industry: null,
};

const entries = (xml: string) =>
  [...xml.matchAll(/<entry>[\s\S]*?<title>(.*?)<\/title>/g)].map((m) => m[1]);

describe('jobsFeed', () => {
  it('lists every open job, newest post first, escaped', () => {
    const xml = jobsFeed('https://jsonresume.org', jobs, none);
    expect(entries(xml)).toEqual([
      'Rust Engineer at Ferrous &amp; &lt;Co&gt;',
      'Designer',
      'Backend Engineer at Acme',
    ]);
    expect(xml).toContain('<title>Hacker News jobs</title>');
    expect(xml).toContain('<updated>2026-12-03T09:00:00.000Z</updated>');
    expect(xml).toContain(
      '<link rel="self" href="https://jsonresume.org/jobs/feed.xml"/>'
    );
    expect(xml).toContain('<id>https://jsonresume.org/jobs/2</id>');
    expect(xml).toContain('Remote, anywhere · Berlin, DE · $150k–$200k · Rust');
  });

  it("narrows by the board's filters and names them", () => {
    const params = { ...none, q: 'rust', where: 'anywhere', pay: '150000' };
    const xml = jobsFeed('https://jsonresume.org', jobs, params);
    expect(entries(xml)).toEqual(['Rust Engineer at Ferrous &amp; &lt;Co&gt;']);
    expect(xml).toContain(
      '<title>Hacker News jobs: “rust”, remote anywhere, $150k+</title>'
    );
    expect(xml).toContain(
      'href="https://jsonresume.org/jobs/feed.xml?q=rust&amp;where=anywhere&amp;pay=150000"'
    );
    expect(xml).toContain(
      '<link href="https://jsonresume.org/jobs?q=rust&amp;where=anywhere&amp;pay=150000"/>'
    );
  });

  it('names a search by what it understood, and keeps XML valid', () => {
    const params = { ...none, q: ' rust\u0001 ', level: 'bogus', pay: '500' };
    const xml = jobsFeed('https://x.test', jobs, params);
    expect(xml).toContain('<title>Hacker News jobs: “rust”, $500+</title>');
    expect(xml).toContain(
      '<id>https://x.test/jobs/feed.xml?q=rust&amp;pay=500</id>'
    );
    expect(xml.includes('\u0001')).toBe(false);
  });

  it('ignores filters it does not know, as the board does', () => {
    const params = { ...none, where: 'moon', level: 'toString', in: 'x' };
    expect(readFilters(params)).toEqual(noFilters);
    expect(describeFilters(readFilters(params))).toBe('');
    expect(entries(jobsFeed('https://x.test', jobs, params))).toHaveLength(3);
  });
});

function Board() {
  useFilteredJobs(jobs);
  return <FeedLink />;
}

describe('FeedLink', () => {
  it('links the feed with the filters on screen, by beacon', async () => {
    window.history.replaceState(null, '', '/jobs?q=rust&where=remote');
    render(
      <RegistryProvider>
        <Board />
      </RegistryProvider>
    );
    await act(async () => {});
    const link = screen.getByRole('link', { name: /Follow this search/ });
    expect(link).toHaveAttribute('href', '/jobs/feed.xml?q=rust&where=remote');
    link.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(link);
    expect(trackLeaving).toHaveBeenCalledWith('jobs_board_action', {
      action: 'feed',
      filtered: true,
    });
    window.history.replaceState(null, '', '/');
  });
});
