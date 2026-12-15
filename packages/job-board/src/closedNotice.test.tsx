import type { Job } from '@repo/api';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ClosedNotice } from './ClosedNotice';

const job = (company: string, companySlug: string | null) =>
  ({ company, companySlug } as Job);

const notice = (j: Job, similar: number) =>
  render(<ClosedNotice job={j} boardHref="/jobs" similar={similar} />)
    .container;

describe('ClosedNotice', () => {
  it('points to the company’s other jobs and the open jobs like it', () => {
    const box = notice(job('Acme', 'acme'), 5);
    expect(box.textContent).toContain(
      'The company may still be hiring: see other jobs at Acme, or 5 open jobs like it.'
    );
    const links = [...box.querySelectorAll('a')].map((a) => [
      a.getAttribute('href'),
      a.dataset.action,
    ]);
    expect(links).toEqual([
      ['/jobs/companies/acme', 'notice-company'],
      ['#similar-jobs', 'notice-similar'],
    ]);
  });

  it('searches for a company without a page, and reads well with less', () => {
    const box = notice(job('Beta Co', null), 0);
    expect(box.querySelector('a')?.getAttribute('href')).toBe(
      '/jobs?q=Beta%20Co'
    );
    expect(box.textContent).toContain('hiring: see other jobs at Beta Co.');
    expect(notice(job('', null), 1).textContent).toContain(
      'hiring. See one open job like it.'
    );
    expect(notice(job('', null), 0).textContent).toContain('still be hiring.');
  });
});
