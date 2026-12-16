import { SIGNED_IN_HINT } from '@repo/api/cookies';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FeedbackGate, newTab } from './Gate';
import { openFeedback } from './open';
import { DWELL_MS, PAGES_FIRST } from './remember';

vi.mock('./ui/FeedbackCard', () => ({
  default: ({
    question,
    onDone,
  }: {
    question: { id: string };
    onDone: () => void;
  }) => (
    <>
      <p>card for {question.id}</p>
      <button onClick={onDone}>done</button>
    </>
  ),
}));

const signIn = (on: boolean) => {
  document.cookie = `${SIGNED_IN_HINT}=1; path=/${on ? '' : '; max-age=0'}`;
};
/** Signed in, with enough pages seen. */
const ready = () => {
  signIn(true);
  window.localStorage.setItem(
    'jr:feedback',
    JSON.stringify({ views: PAGES_FIRST, done: [] })
  );
};

const wait = async (ms: number) => {
  await act(async () => {
    vi.advanceTimersByTime(ms);
  });
  // The card is a lazy chunk: let it resolve.
  await act(async () => {
    await vi.dynamicImportSettled();
  });
};

beforeEach(() => {
  signIn(false);
  window.localStorage.clear();
  newTab();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  vi.setSystemTime(new Date('2026-12-20T12:00:00Z'));
});
afterEach(() => vi.useRealTimers());

describe('FeedbackGate', () => {
  it('shows the page’s question after time on it, once enough pages were seen', async () => {
    ready();
    render(<FeedbackGate path="/jobs" />);
    await wait(DWELL_MS - 1000);
    expect(screen.queryByText(/card for/)).toBeNull();
    await wait(1000);
    expect(screen.getByText(/card for 2026-12-jobs-fit/)).toBeInTheDocument();
    const kept = JSON.parse(window.localStorage.getItem('jr:feedback') ?? '{}');
    expect(kept.shownAt).toBe(Date.now());
  });

  it('never on a first visit, a resume page or a task', async () => {
    const { rerender } = render(<FeedbackGate path="/jobs" />);
    await wait(DWELL_MS);
    expect(screen.queryByText(/card for/)).toBeNull();
    ready();
    for (const path of ['/@ada', '/start', '/dashboard/editor']) {
      rerender(<FeedbackGate path={path} />);
      await wait(DWELL_MS);
      expect(screen.queryByText(/card for/)).toBeNull();
    }
  });

  it('never asks a signed-out visitor, whose Feedback link still opens it', async () => {
    ready();
    signIn(false);
    render(<FeedbackGate path="/jobs" />);
    await wait(DWELL_MS * 2);
    expect(screen.queryByText(/card for/)).toBeNull();
    await act(async () => openFeedback());
    await wait(0);
    expect(screen.getByText(/card for 2026-12-jobs-fit/)).toBeInTheDocument();
  });

  it('counts the pages seen', () => {
    const { rerender } = render(<FeedbackGate path="/" />);
    rerender(<FeedbackGate path="/themes" />);
    const kept = JSON.parse(window.localStorage.getItem('jr:feedback') ?? '{}');
    expect(kept.views).toBe(2);
  });

  it('opens at once from a Feedback link, even on a first visit or a task', async () => {
    render(<FeedbackGate path="/dashboard/editor" />);
    await act(async () => openFeedback());
    await wait(0);
    expect(screen.getByText(/card for 2026-12-working/)).toBeInTheDocument();
  });

  it('opens at once on a page reached at #feedback', async () => {
    window.history.replaceState(null, '', '/jobs#feedback');
    render(<FeedbackGate path="/jobs" />);
    await wait(0);
    expect(screen.getByText(/card for 2026-12-jobs-fit/)).toBeInTheDocument();
    window.history.replaceState(null, '', '/');
  });

  it('comes back once after a task put it away, though the browser forgets', async () => {
    ready();
    const { rerender } = render(<FeedbackGate path="/dashboard/resume" />);
    await wait(DWELL_MS);
    expect(screen.getByText(/card for/)).toBeInTheDocument();
    rerender(<FeedbackGate path="/dashboard/editor" />);
    expect(screen.queryByText(/card for/)).toBeNull();
    await wait(DWELL_MS * 2);
    expect(screen.queryByText(/card for/)).toBeNull();
    // Back from the task: once, after time on the page.
    rerender(<FeedbackGate path="/dashboard" />);
    await wait(DWELL_MS - 1000);
    expect(screen.queryByText(/card for/)).toBeNull();
    await wait(1000);
    expect(screen.getByText(/card for/)).toBeInTheDocument();
    rerender(<FeedbackGate path="/dashboard/editor" />);
    // Storage cleared or off: the tab still remembers it asked.
    window.localStorage.clear();
    ready();
    rerender(<FeedbackGate path="/dashboard/resume" />);
    await wait(DWELL_MS * 2);
    expect(screen.queryByText(/card for/)).toBeNull();
  });

  it('does not come back for a question answered meanwhile', async () => {
    ready();
    const { rerender } = render(<FeedbackGate path="/dashboard/resume" />);
    await wait(DWELL_MS);
    rerender(<FeedbackGate path="/dashboard/editor" />);
    window.localStorage.setItem(
      'jr:feedback',
      JSON.stringify({ views: PAGES_FIRST, done: ['2026-12-working'] })
    );
    rerender(<FeedbackGate path="/dashboard" />);
    await wait(DWELL_MS * 2);
    expect(screen.queryByText(/card for/)).toBeNull();
  });

  it('comes back only where it is the page’s question', async () => {
    ready();
    const { rerender } = render(<FeedbackGate path="/dashboard/jobs" />);
    await wait(DWELL_MS);
    expect(screen.getByText(/card for 2026-12-jobs-fit/)).toBeInTheDocument();
    rerender(<FeedbackGate path="/dashboard/editor" />);
    rerender(<FeedbackGate path="/dashboard" />);
    await wait(DWELL_MS * 2);
    expect(screen.queryByText(/card for/)).toBeNull();
  });

  it('does not come back after one opened from a Feedback link', async () => {
    ready();
    const { rerender } = render(<FeedbackGate path="/dashboard/resume" />);
    await wait(DWELL_MS);
    rerender(<FeedbackGate path="/dashboard/editor" />);
    await act(async () => openFeedback());
    await wait(0);
    fireEvent.click(screen.getByRole('button', { name: 'done' }));
    rerender(<FeedbackGate path="/dashboard" />);
    await wait(DWELL_MS * 2);
    expect(screen.queryByText(/card for/)).toBeNull();
  });
});
