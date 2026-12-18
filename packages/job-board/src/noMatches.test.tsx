import { RegistryProvider } from '@effect/atom-react';
import type { JobSummary } from '@repo/api';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { loosenings, noFilters } from './filters';
import { JobBoardPage } from './JobBoardPage';

const track = vi.fn();
vi.mock('@repo/posthog/browser', () => ({
  track: (...args: unknown[]) => track(...args),
  trackLeaving: vi.fn(),
}));

const job = (id: number, overrides: Partial<JobSummary>): JobSummary => ({
  id,
  title: 'Engineer',
  company: 'Acme',
  location: null,
  remote: 'onsite',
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

const jobs = [
  job(1, { title: 'Rust Engineer', remote: 'remote_global' }),
  job(2, { title: 'Go Engineer', remote: 'remote_global' }),
  job(3, { title: 'Designer', seniority: 'junior', remote: 'remote_region' }),
];

describe('when nothing matches', () => {
  it('names each filter whose removal alone brings jobs back, most first', () => {
    const filters = {
      ...noFilters,
      where: 'anywhere',
      seniority: 'junior',
    } as const;
    expect(loosenings(jobs, filters)).toEqual([
      { key: 'seniority', total: 2 },
      { key: 'where', total: 1 },
    ]);
    // Taking any one away still finds nothing: no suggestion.
    expect(
      loosenings(jobs, { ...noFilters, query: 'cobol', seniority: 'intern' })
    ).toEqual([]);
  });

  it('offers them on the board, and one click takes that filter away', async () => {
    window.history.replaceState(null, '', '/?where=anywhere&level=junior');
    track.mockClear();
    render(
      <RegistryProvider>
        <JobBoardPage
          board={{ jobs, thread: null }}
          links={{ job: (id) => `/jobs/${id}`, matches: '/dashboard/jobs' }}
        />
      </RegistryProvider>
    );
    expect(screen.getByText('No jobs match')).toBeInTheDocument();
    const without = screen.getByRole('button', { name: /^Without Junior/ });
    expect(without).toHaveTextContent('Without Junior: 2 jobs');
    expect(
      screen.getByRole('button', { name: 'Without Remote, anywhere: 1 job' })
    ).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(without);
    });
    expect(track).toHaveBeenCalledWith('jobs_board_action', {
      action: 'loosen',
      filter: 'seniority',
      results: 2,
    });
    expect(screen.getByRole('link', { name: 'Rust Engineer' })).toBeVisible();
    window.history.replaceState(null, '', '/');
  });

  it('names a country the same on its chip and its button (review)', async () => {
    window.history.replaceState(null, '', '/?in=us&q=cobol');
    render(
      <RegistryProvider>
        <JobBoardPage
          board={{ jobs, thread: null }}
          links={{ job: (id) => `/jobs/${id}`, matches: '/dashboard/jobs' }}
        />
      </RegistryProvider>
    );
    expect(screen.getAllByText(/Open to United States/).length).toBe(2);
    window.history.replaceState(null, '', '/');
  });
});
