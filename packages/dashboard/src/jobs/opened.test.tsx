import { RegistryProvider } from '@effect/atom-react';
import type { DecidedJob } from '@repo/api';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DecisionCard } from './DecisionCard';

const { trackLeaving, track } = vi.hoisted(() => ({
  trackLeaving: vi.fn(),
  track: vi.fn(),
}));
vi.mock('@repo/posthog/browser', () => ({ trackLeaving, track }));

const job = (id: number): DecidedJob => ({
  id,
  title: `Engineer ${id}`,
  company: 'Acme',
  location: null,
  remote: 'remote_global',
  remoteRegions: [],
  seniority: 'senior',
  employmentType: 'full_time',
  salary: null,
  salaryMin: null,
  salaryMax: null,
  skills: ['React'],
  postedAt: '2026-11-01T15:00:00Z',
  months: 1,
  score: 82,
  mark: null,
  role: null,
  why: null,
  decision: {
    verdict: 'apply',
    chance: 80,
    appeal: 70,
    value: 63,
    reasons: [],
    shown: [],
    missing: [],
    sectors: [],
    stage: 'unspecified',
  },
});

const card = (id: number) =>
  render(
    <RegistryProvider>
      <DecisionCard job={job(id)} position={3} view="apply" onMark={vi.fn()} />
    </RegistryProvider>
  );

const link = (id: number) =>
  screen.getByRole('link', { name: `Engineer ${id}` });

describe('job_opened', () => {
  beforeEach(() => {
    trackLeaving.mockClear();
    track.mockClear();
  });

  it('is sent by beacon, as the link leaves the page', () => {
    card(12);
    fireEvent.click(link(12));
    expect(trackLeaving).toHaveBeenCalledWith('job_opened', {
      job_id: 12,
      verdict: 'apply',
      position: 3,
      view: 'apply',
      chance: 80,
      appeal: 70,
      newTab: false,
    });
    expect(track).not.toHaveBeenCalledWith('job_opened', expect.anything());
  });

  it('counts opening in a new tab: middle click, or a click with a key', () => {
    card(12);
    fireEvent(
      link(12),
      new MouseEvent('auxclick', { bubbles: true, button: 1 })
    );
    fireEvent.click(link(12), { metaKey: true });
    expect(trackLeaving.mock.calls.map(([, p]) => p.newTab)).toEqual([
      true,
      true,
    ]);
  });

  it('ignores a right click', () => {
    card(12);
    fireEvent(
      link(12),
      new MouseEvent('auxclick', { bubbles: true, button: 2 })
    );
    expect(trackLeaving).not.toHaveBeenCalled();
  });

  it('counts a job once, not under a job whose id starts the same', () => {
    card(12);
    card(123);
    fireEvent.click(link(123));
    expect(trackLeaving.mock.calls.map(([, p]) => p.job_id)).toEqual([123]);
  });
});
