import type { Job } from '@repo/api';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { JobLinks } from './JobLinks';

const job = (over: Partial<Job>) =>
  ({
    id: 7,
    company: 'Acme',
    companySlug: 'acme',
    closed: false,
    ...over,
  } as Job);

const links = (j: Job) =>
  [
    ...render(
      <JobLinks job={j} boardHref="/jobs" />
    ).container.querySelectorAll('a'),
  ].map((a) => [a.getAttribute('href'), a.textContent]);

describe('JobLinks', () => {
  it('says other jobs only when the company has more open', () => {
    expect(links(job({ companyOpen: 3, companyPage: true }))[0]).toEqual([
      '/jobs/companies/acme',
      'Other jobs at Acme',
    ]);
    expect(links(job({ companyOpen: 1, companyPage: true }))[0]?.[1]).toBe(
      'Acme on the board'
    );
    expect(
      links(job({ closed: true, companyOpen: 0, companyPage: true }))[0]?.[1]
    ).toBe('Acme on the board');
    expect(
      links(job({ closed: true, companyOpen: 1, companyPage: true }))[0]?.[1]
    ).toBe('Other jobs at Acme');
  });

  it('links no company page that would be a 404', () => {
    expect(
      links(job({ closed: true, companyOpen: 0, companyPage: false }))
    ).toEqual([['/api/jobs/7/document', 'This job (job.json)']]);
  });

  it('searches the board for a company without a slug', () => {
    expect(
      links(job({ companySlug: '', companyPage: false, companyOpen: 0 }))[0]
    ).toEqual(['/jobs?q=Acme', 'Acme on the board']);
  });
});
