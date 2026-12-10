import { act, fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FeedbackQuestion } from './questions';
import { recall } from './remember';
import FeedbackCard from './ui/FeedbackCard';

const calls = vi.hoisted(() => ({
  answers: [] as unknown[],
  comments: [] as unknown[],
  fail: false,
  track: [] as Array<[string, Record<string, unknown>]>,
}));
vi.mock('@repo/posthog/browser', () => ({
  track: (event: string, props: Record<string, unknown>) =>
    calls.track.push([event, props]),
}));
vi.mock('@repo/api-client', async () => {
  const { Atom } = await import('effect/reactivity');
  const { Effect } = await import('effect');
  return {
    feedbackAnswerAtom: Atom.fn((arg: unknown) => {
      calls.answers.push(arg);
      return calls.fail
        ? Effect.fail('down')
        : Effect.succeed({ id: '00000000-0000-4000-8000-000000000001' });
    }),
    feedbackCommentAtom: Atom.fn((arg: unknown) => {
      calls.comments.push(arg);
      return Effect.succeed({ saved: true });
    }),
  };
});

const question: FeedbackQuestion = {
  id: 'q1',
  from: '2026-12-10',
  text: 'How is jsonresume.org working for you?',
  ask: {
    sad: 'What got in your way?',
    okay: 'What would make it better?',
    happy: 'What do you use it for most?',
  },
};

const show = () => {
  const onDone = vi.fn();
  const view = render(
    <FeedbackCard question={question} path="/jobs/123" onDone={onDone} />
  );
  return { onDone, ...view };
};
const actions = () =>
  calls.track
    .filter(([e]) => e === 'feedback_card')
    .map(([, p]) => p['action']);

beforeEach(() => {
  window.localStorage.clear();
  calls.answers.length = 0;
  calls.comments.length = 0;
  calls.track.length = 0;
  calls.fail = false;
});

describe('FeedbackCard', () => {
  it('asks with three faces, passes axe, and counts being seen', async () => {
    const { container } = show();
    expect(screen.getByText(question.text)).toBeInTheDocument();
    for (const name of ['Not good', 'Okay', 'Good'])
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    const found = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(found.violations.map((v) => v.id)).toEqual([]);
    expect(actions()).toEqual(['shown']);
  });

  it('sends a face at once, then an optional comment', async () => {
    const { onDone } = show();
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: 'Okay' }))
    );
    expect(calls.answers).toEqual([
      { payload: { question: 'q1', score: 'okay', path: '/jobs/123' } },
    ]);
    expect(recall().done).toEqual(['q1']);
    expect(recall().quietUntil).toBeUndefined();
    const box = await screen.findByRole('textbox', {
      name: /What would make it better/,
    });
    expect(box).toHaveFocus();
    fireEvent.change(box, { target: { value: '  More remote jobs ' } });
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    );
    expect(calls.comments).toEqual([
      {
        payload: {
          id: '00000000-0000-4000-8000-000000000001',
          comment: 'More remote jobs',
        },
      },
    ]);
    expect(
      screen.getByText('Thank you. We read every one.')
    ).toBeInTheDocument();
    expect(actions()).toEqual(['shown', 'answered', 'commented']);
    expect(onDone).not.toHaveBeenCalled();
  });

  it('closes with Escape from anywhere, and stays quiet for a month after', () => {
    const { onDone } = show();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onDone).toHaveBeenCalledOnce();
    expect(recall().done).toEqual(['q1']);
    expect(recall().quietUntil).toBeGreaterThan(Date.now());
    expect(calls.answers).toEqual([]);
    expect(actions()).toEqual(['shown', 'closed']);
  });

  it('closes with ✕', () => {
    const { onDone } = show();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onDone).toHaveBeenCalledOnce();
    expect(actions()).toEqual(['shown', 'closed']);
  });

  it('leaves Escape to an open menu or dialog, and to typing elsewhere', () => {
    const { onDone } = show();
    const menu = document.createElement('div');
    menu.setAttribute('role', 'menu');
    document.body.append(menu);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    menu.remove();
    const field = document.createElement('input');
    document.body.append(field);
    field.focus();
    fireEvent.keyDown(field, { key: 'Escape' });
    field.remove();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('skipping the comment closes without the quiet month', async () => {
    const { onDone } = show();
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: 'Good' }))
    );
    fireEvent.click(await screen.findByRole('button', { name: 'No thanks' }));
    expect(onDone).toHaveBeenCalledOnce();
    expect(recall().quietUntil).toBeUndefined();
    expect(actions()).toEqual(['shown', 'answered', 'skipped']);
  });

  it('says so when the answer didn’t send, and lets it be tried again', async () => {
    calls.fail = true;
    show();
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: 'Not good' }))
    );
    expect(screen.getByRole('alert')).toHaveTextContent('didn’t send');
    expect(recall().done).toEqual([]);
    expect(screen.getByRole('button', { name: 'Not good' })).toBeEnabled();
  });
});
