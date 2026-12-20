import { act, fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { recall } from './remember';
import InlineQuestion, { importRead } from './ui/Inline';

const calls = vi.hoisted(() => ({
  answers: [] as unknown[],
  comments: [] as unknown[],
  fail: false,
  failComment: false,
  noId: false,
  unsaved: false,
  track: [] as Array<[string, Record<string, unknown>]>,
}));
vi.mock('@repo/posthog/browser', () => ({
  track: (event: string, props: Record<string, unknown>) =>
    calls.track.push([event, props]),
  trackLeaving: (event: string, props: Record<string, unknown>) =>
    calls.track.push([event, props]),
}));
vi.mock('@repo/api-client', async () => {
  const { Atom } = await import('effect/reactivity');
  const { Effect } = await import('effect');
  return {
    useSignedInHint: () => false,
    feedbackAnswerAtom: Atom.fn((arg: unknown) => {
      calls.answers.push(arg);
      return calls.fail
        ? Effect.fail('down')
        : Effect.succeed({
            id: calls.noId ? '' : '00000000-0000-4000-8000-000000000002',
          });
    }),
    feedbackCommentAtom: Atom.fn((arg: unknown) => {
      calls.comments.push(arg);
      return calls.failComment
        ? Effect.fail('down')
        : Effect.succeed({ saved: !calls.unsaved });
    }),
  };
});

const actions = () =>
  calls.track
    .filter(([e]) => e === 'feedback_card')
    .map(([, p]) => [p['action'], p['question'], p['area']]);

beforeEach(() => {
  window.localStorage.clear();
  calls.answers.length = 0;
  calls.comments.length = 0;
  calls.track.length = 0;
  calls.fail = false;
  calls.failComment = false;
  calls.noId = false;
  calls.unsaved = false;
});

describe('InlineQuestion after an import', () => {
  it('keeps rules and model reads apart', () => {
    expect(importRead(true).id).toBe('start-import-rules');
    expect(importRead(false).id).toBe('start-import-ai');
  });

  it('asks with three faces in the page, passes axe, and counts being seen', async () => {
    const { container } = render(
      <InlineQuestion question={importRead(true)} path="/start" />
    );
    expect(screen.getByText('Did we read your resume right?')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
    const result = await axe.run(container);
    expect(result.violations).toEqual([]);
    expect(actions()).toEqual([['shown', 'start-import-rules', 'start']]);
  });

  it('sends the face, then an optional comment, and remembers the answer', async () => {
    render(<InlineQuestion question={importRead(true)} path="/start" />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Not good' }));
    });
    expect(calls.answers).toEqual([
      {
        payload: {
          question: 'start-import-rules',
          score: 'sad',
          path: '/start',
        },
      },
    ]);
    expect(screen.getByText('Thanks! What did we get wrong?')).toBeVisible();
    // Not focused at once: it sits in the page, not over it.
    expect(document.activeElement?.tagName).not.toBe('TEXTAREA');
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'The jobs were in the wrong order' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    });
    expect(calls.comments).toHaveLength(1);
    expect(screen.getByText('Thank you. We read every one.')).toBeVisible();
    expect(recall().done).toContain('start-import-rules');
    expect(actions().map(([a]) => a)).toEqual([
      'shown',
      'answered',
      'commented',
    ]);
  });

  it('is not asked again in a browser that answered it', () => {
    window.localStorage.setItem(
      'jr:feedback',
      JSON.stringify({ views: 3, done: ['start-import-rules'] })
    );
    const { container } = render(
      <InlineQuestion question={importRead(true)} path="/start" />
    );
    expect(container).toBeEmptyDOMElement();
    expect(actions()).toEqual([]);
  });

  it('says when the answer did not send, and lets them try again', async () => {
    calls.fail = true;
    render(<InlineQuestion question={importRead(false)} path="/start" />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Good' }));
    });
    expect(screen.getByRole('alert')).toHaveTextContent('didn’t send');
    expect(screen.getByRole('button', { name: 'Good' })).toBeEnabled();
    expect(recall().done).toEqual([]);
  });

  it('says when a comment did not send, and keeps it to send again', async () => {
    calls.failComment = true;
    render(<InlineQuestion question={importRead(true)} path="/start" />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Okay' }));
    });
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'Two jobs were one' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    });
    expect(screen.getByRole('alert')).toHaveTextContent('didn’t send');
    expect(screen.getByRole('textbox')).toHaveValue('Two jobs were one');
    expect(screen.queryByText('Thank you. We read every one.')).toBeNull();
    expect(actions().map(([a]) => a)).toEqual(['shown', 'answered', 'failed']);
  });

  it('counts an answer or comment the server let go as failed', async () => {
    calls.noId = true;
    render(<InlineQuestion question={importRead(true)} path="/start" />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Okay' }));
    });
    // Nothing to add a comment to: no comment asked for.
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(actions().map(([a]) => a)).toEqual(['shown', 'failed']);
    expect(recall().done).not.toContain('start-import-rules');
  });

  it('counts a comment that was not kept as failed', async () => {
    calls.unsaved = true;
    render(<InlineQuestion question={importRead(false)} path="/start" />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Good' }));
    });
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'Fine' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    });
    expect(actions().map(([a]) => a)).toEqual(['shown', 'answered', 'failed']);
  });
});
