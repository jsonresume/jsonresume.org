import type { JobSummary } from '@repo/api';
import { act } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JobCard } from './JobCard';

vi.mock('@repo/posthog/browser', () => ({ track: vi.fn() }));

const job: JobSummary = {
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
  skills: ['Go'],
  postedAt: '2026-12-07T08:00:00Z',
  months: 1,
};

afterEach(() => vi.useRealTimers());

describe('hydrating a job card later than it was rendered', () => {
  it('keeps the rendered "posted" text instead of re-rendering (React #418)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-07T20:00:00Z'));
    const html = renderToString(<JobCard job={job} href="/jobs/1" />);
    expect(html).toContain('Today');
    // A tab restored the next day hydrates the same HTML.
    vi.setSystemTime(new Date('2026-12-08T21:00:00Z'));
    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.append(container);
    const recoverable = vi.fn();
    await act(async () => {
      hydrateRoot(container, <JobCard job={job} href="/jobs/1" />, {
        onRecoverableError: recoverable,
      });
    });
    expect(recoverable).not.toHaveBeenCalled();
    expect(container.textContent).toContain('Today');
    container.remove();
  });
});
