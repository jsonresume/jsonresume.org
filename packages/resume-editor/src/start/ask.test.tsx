import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const track = vi.hoisted(() => vi.fn());
vi.mock('@repo/posthog/browser', () => ({ track, trackLeaving: track }));
import { askInUrl, clearStartAsk, keepStartAsk, readStartAsk } from './ask';
import { StartAskNext, StartAskNote } from './AskNext';

afterEach(() => {
  clearStartAsk();
  track.mockClear();
  window.history.replaceState(null, '', '/');
});

describe('a question brought to /start', () => {
  it('is read from the address only when it is one of Pathways’ own', () => {
    expect(askInUrl('?do=tailor&job=123')).toEqual({
      do: 'tailor',
      job: '123',
    });
    expect(askInUrl('?do=tailor')).toBeUndefined();
    expect(askInUrl('?do=Delete+my+resume&job=1')).toBeUndefined();
    expect(askInUrl('?ask=anything')).toBeUndefined();
  });

  it('is kept for a day, then let go', () => {
    keepStartAsk({ do: 'interview', job: '9' });
    expect(readStartAsk()).toEqual({ do: 'interview', job: '9' });
    expect(readStartAsk(Date.now() + 25 * 60 * 60 * 1000)).toBeUndefined();
    localStorage.setItem(
      'jr-start-ask',
      JSON.stringify({ do: 'tailor', job: 'x; rm', at: Date.now() })
    );
    expect(readStartAsk()).toBeUndefined();
  });

  it('is noted on /start and offered in the editor after saving', async () => {
    window.history.replaceState(null, '', '/start?do=cover-letter&job=42');
    render(<StartAskNote />);
    expect(
      await screen.findByText(/Pathways will write a cover letter for the job/)
    ).toBeTruthy();
    expect(track).toHaveBeenCalledWith('start_job_ask', { do: 'cover-letter' });

    const { rerender } = render(<StartAskNext saved={false} />);
    expect(screen.queryByRole('link', { name: /Ask Pathways/ })).toBeNull();
    rerender(<StartAskNext saved />);
    const next = await screen.findByRole('link', {
      name: 'Ask Pathways to write a cover letter for the job',
    });
    expect(next).toHaveAttribute(
      'href',
      '/dashboard/pathways?do=cover-letter&job=42'
    );
  });
});
