// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ResumeUnavailablePage } from './ResumeUnavailablePage';

vi.mock('@tanstack/react-router', () => ({
  useRouter: () => ({ navigate: vi.fn(), preloadRoute: vi.fn() }),
}));
const track = vi.fn();
vi.mock('@repo/posthog/browser', () => ({
  track: (...args: unknown[]) => track(...args),
}));
afterEach(cleanup);

const unpublished = {
  kind: 'unpublished',
  username: 'ada',
  file: 'resume.json',
} as const;

describe('ResumeUnavailablePage', () => {
  it('asks a visitor to an unpublished page whether it is theirs', () => {
    render(<ResumeUnavailablePage problem={unpublished} />);
    expect(screen.getByText('@ada hasn’t published yet')).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Is this you? Sign in' })
    ).toHaveProperty('pathname', '/signin');
  });

  it('shows the signed-in owner how to fill their own page', () => {
    render(<ResumeUnavailablePage problem={unpublished} owner />);
    expect(screen.getByText('Your page is waiting for a resume')).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Make your resume' })
    ).toHaveProperty('pathname', '/start');
    expect(
      screen.getByRole('link', { name: 'Open the editor' })
    ).toHaveProperty('pathname', '/dashboard/editor');
    expect(screen.queryByRole('link', { name: /Sign in/ })).toBeNull();
    expect(track).toHaveBeenCalledWith('resume_unavailable', {
      problem: 'unpublished',
      owner: true,
    });
  });

  it('keeps the visitor copy for other problems, even for the owner', () => {
    render(
      <ResumeUnavailablePage
        problem={{ ...unpublished, kind: 'private' }}
        owner
      />
    );
    expect(screen.getByText('@ada keeps their resume private')).toBeTruthy();
  });
});
