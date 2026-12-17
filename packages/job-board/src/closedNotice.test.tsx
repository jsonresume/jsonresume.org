import type { Job } from '@repo/api';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ClosedNotice } from './ClosedNotice';

const job = (
  company: string,
  companySlug: string | null,
  companyOpen?: number
) => ({ company, companySlug, companyOpen } as Job);

const notice = (j: Job, similar: number) =>
  render(<ClosedNotice job={j} boardHref="/jobs" similar={similar} />)
    .container;

const links = (box: HTMLElement) =>
  [...box.querySelectorAll('a')].map((a) => [
    a.getAttribute('href'),
    a.dataset.action,
  ]);

describe('ClosedNotice', () => {
  it('points to the company’s open jobs, the jobs like it and the board', () => {
    const box = notice(job('Acme', 'acme', 2), 5);
    expect(box.textContent).toContain(
      'Acme is still hiring: see its 2 open jobs. See 5 open jobs like it, or every open job.'
    );
    expect(links(box)).toEqual([
      ['/jobs/companies/acme', 'notice-company'],
      ['#similar-jobs', 'notice-similar'],
      ['/jobs', 'notice-board'],
    ]);
    expect(notice(job('Acme', 'acme', 1), 0).textContent).toContain(
      'see its open job. Browse the open jobs.'
    );
  });

  it('does not send people to a company with nothing open', () => {
    const box = notice(job('Acme', 'acme', 0), 1);
    expect(box.textContent).not.toContain('hiring');
    expect(box.textContent).toContain(
      'removed it. See one open job like it, or every open job.'
    );
    expect(links(box).map(([, action]) => action)).toEqual([
      'notice-similar',
      'notice-board',
    ]);
    expect(notice(job('Acme', 'acme'), 0).textContent).toContain(
      'removed it. Browse the open jobs.'
    );
  });

  it('searches for a company without a page', () => {
    const box = notice(job('Beta Co', null, 1), 0);
    expect(box.querySelector('a')?.getAttribute('href')).toBe(
      '/jobs?q=Beta%20Co'
    );
    expect(notice(job('', null, 3), 0).textContent).not.toContain(
      'still hiring'
    );
  });
});
