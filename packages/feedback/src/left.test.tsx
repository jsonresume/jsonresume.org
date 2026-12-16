import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FeedbackQuestion } from './questions';
import FeedbackCard from './ui/FeedbackCard';

const calls = vi.hoisted(() => ({
  sent: [] as Array<{ beacon: boolean; props: Record<string, unknown> }>,
}));
vi.mock('@repo/posthog/browser', () => ({
  track: (_: string, props: Record<string, unknown>) =>
    calls.sent.push({ beacon: false, props }),
  trackLeaving: (_: string, props: Record<string, unknown>) =>
    calls.sent.push({ beacon: true, props }),
}));
vi.mock('@repo/api-client', async () => {
  const { Atom } = await import('effect/reactivity');
  const { Effect } = await import('effect');
  return {
    useSignedInHint: () => false,
    feedbackAnswerAtom: Atom.fn(() =>
      Effect.succeed({ id: '00000000-0000-4000-8000-000000000001' })
    ),
    feedbackCommentAtom: Atom.fn(() => Effect.succeed({ saved: true })),
  };
});

const question: FeedbackQuestion = {
  id: 'q1',
  from: '2026-12-10',
  text: 'How is jsonresume.org working for you?',
  ask: { sad: 'Why?', okay: 'Better how?', happy: 'For what?' },
};

const show = () =>
  render(
    <FeedbackCard
      question={question}
      invited={false}
      path="/jobs/123"
      onDone={() => {}}
    />
  );

const left = () => calls.sent.filter((c) => c.props['action'] === 'left');

beforeEach(() => {
  window.localStorage.clear();
  calls.sent.length = 0;
  vi.useRealTimers();
});

describe('a card left unanswered', () => {
  it('is counted by beacon when the page closes, with its seconds on screen', () => {
    vi.useFakeTimers({ now: 1_000_000, toFake: ['Date'] });
    show();
    vi.setSystemTime(1_000_000 + 42_400);
    window.dispatchEvent(new Event('pagehide'));
    window.dispatchEvent(new Event('pagehide'));
    expect(left()).toEqual([
      {
        beacon: true,
        props: {
          action: 'left',
          question: 'q1',
          area: 'jobs',
          via: 'asked',
          again: false,
          seconds: 42,
          to: 'page',
        },
      },
    ]);
  });

  it('is counted when a task puts it away', () => {
    show().unmount();
    expect(left().map((c) => [c.beacon, c.props['to']])).toEqual([
      [false, 'task'],
    ]);
  });

  it('is not counted once answered', async () => {
    const view = show();
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: 'Good' }))
    );
    window.dispatchEvent(new Event('pagehide'));
    view.unmount();
    expect(left()).toEqual([]);
  });

  it('is not counted once closed', () => {
    const view = show();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    window.dispatchEvent(new Event('pagehide'));
    view.unmount();
    expect(left()).toEqual([]);
  });

  it('says when it was shown again after a task', () => {
    render(
      <FeedbackCard
        question={question}
        invited={false}
        again
        path="/dashboard"
        onDone={() => {}}
      />
    );
    const shown = calls.sent.find((c) => c.props['action'] === 'shown');
    expect(shown?.props).toMatchObject({ again: true, area: 'dashboard' });
  });
});
