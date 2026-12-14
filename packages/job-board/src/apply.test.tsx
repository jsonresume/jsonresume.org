import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApplyActions } from './ApplyActions';
import { jobPageClicks } from './tracking';

const trackLeaving = vi.fn();
vi.mock('@repo/posthog/browser', () => ({
  track: vi.fn(),
  trackLeaving: (...args: unknown[]) => trackLeaving(...args),
}));

describe('ApplyActions', () => {
  it('links a web address as Apply, with nothing to copy', () => {
    render(<ApplyActions href="https://acme.com/jobs" />);
    expect(screen.getByRole('link', { name: 'Apply' })).toHaveAttribute(
      'href',
      'https://acme.com/jobs'
    );
    expect(screen.queryByRole('button', { name: 'Copy address' })).toBeNull();
  });

  it('shows an email address and copies it, for when no mail app opens', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    render(
      <div onClickCapture={jobPageClicks(false)}>
        <ApplyActions href="mailto:jobs@acme.com" />
      </div>
    );
    expect(
      screen.getByRole('link', { name: 'Apply by email' })
    ).toHaveAttribute('href', 'mailto:jobs@acme.com');
    expect(screen.getByText('jobs@acme.com')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Copy address' }));
    expect(writeText).toHaveBeenCalledWith('jobs@acme.com');
    await waitFor(() => expect(screen.getByText('Copied')).toBeInTheDocument());
    expect(trackLeaving).toHaveBeenCalledWith('job_page_action', {
      action: 'copy-email',
      closed: false,
      via_start: false,
    });
  });
});
