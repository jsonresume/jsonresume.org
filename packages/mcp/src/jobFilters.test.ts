import type { JobSummary } from '@repo/api';
import { describe, expect, it } from 'vitest';
import { searchResult } from './jobFilters';

const job = (id: number, overrides: Partial<JobSummary>): JobSummary => ({
  id,
  title: 'Engineer',
  company: 'Acme',
  location: null,
  remote: 'remote_global',
  remoteRegions: [],
  countryCode: 'DE',
  seniority: 'senior',
  employmentType: 'full_time',
  salary: null,
  salaryMin: null,
  salaryMax: null,
  skills: [],
  postedAt: '2026-12-01T15:00:00Z',
  months: 1,
  ...overrides,
});

describe('search_jobs when nothing matches', () => {
  const jobs = [
    job(1, { title: 'Rust Engineer' }),
    job(2, { title: 'Designer', seniority: 'junior', remote: 'onsite' }),
  ];

  it('lists each filter whose removal alone finds jobs, by its parameter name', () => {
    const none = searchResult(jobs, { where: 'anywhere', seniority: 'junior' });
    expect(none.total).toBe(0);
    expect(none.without).toEqual([
      { filter: 'where', total: 1 },
      { filter: 'seniority', total: 1 },
    ]);
    expect(searchResult(jobs, { query: 'rust' }).without).toEqual([]);
  });
});
