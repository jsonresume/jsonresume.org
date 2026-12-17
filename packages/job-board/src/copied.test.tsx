import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { copiedKind, jobPageCopies } from './tracking';

const track = vi.fn();
vi.mock('@repo/posthog/browser', () => ({
  track: vi.fn(),
  trackLeaving: (...args: unknown[]) => track(...args),
}));

describe('copiedKind', () => {
  it('names what was copied by its shape', () => {
    expect(copiedKind('jobs@acme.com')).toBe('email');
    expect(copiedKind('Apply: https://acme.com/jobs/1')).toBe('link');
    expect(copiedKind('www.acme.com/careers')).toBe('link');
    expect(copiedKind('Senior Engineer, remote')).toBe('text');
    expect(copiedKind('jobs [at] acme (dot) com')).toBe('email');
    expect(copiedKind('https://medium.com/@acme/post')).toBe('link');
    expect(copiedKind(`We are hiring. ${'x'.repeat(100)} jobs@acme.com`)).toBe(
      'long'
    );
  });
});

describe('jobPageCopies', () => {
  it('counts a copy by kind, never the text', () => {
    render(
      <p onCopy={jobPageCopies(false)}>
        Write to <span>jobs@acme.com</span>
      </p>
    );
    const range = document.createRange();
    range.selectNodeContents(screen.getByText('jobs@acme.com'));
    window.getSelection()?.removeAllRanges();
    window.getSelection()?.addRange(range);
    fireEvent.copy(screen.getByText('jobs@acme.com'));
    expect(track).toHaveBeenCalledWith('job_page_copied', {
      what: 'email',
      closed: false,
    });
    expect(JSON.stringify(track.mock.calls)).not.toContain('acme');
  });

  it('counts nothing when nothing is selected', () => {
    track.mockClear();
    window.getSelection()?.removeAllRanges();
    render(<p onCopy={jobPageCopies(true)}>Text</p>);
    fireEvent.copy(screen.getByText('Text'));
    expect(track).not.toHaveBeenCalled();
  });
});
