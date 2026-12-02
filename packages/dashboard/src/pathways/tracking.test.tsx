import { act, renderHook } from '@testing-library/react';
import { Stream } from 'effect';
import { expect, it, vi } from 'vitest';
import { useCopilot } from './useCopilot';

const track = vi.fn();
vi.mock('@repo/posthog/browser', () => ({
  track: (...args: unknown[]) => track(...args),
}));
vi.mock('./stream', () => ({
  reply: () =>
    Stream.make(
      { type: 'tool', id: 't1', name: 'get_resume', status: 'running' },
      { type: 'tool', id: 't1', name: 'get_resume', status: 'done' },
      { type: 'text', delta: 'Here is a sharper summary.' },
      { type: 'done' }
    ),
}));

it('tracks where a question came from and how its reply ended, never the text', async () => {
  const { result } = renderHook(() => useCopilot('ada'));
  await act(async () => {
    result.current.send('Review my summary', 'starter');
    await new Promise((done) => setTimeout(done, 20));
  });
  expect(track).toHaveBeenCalledWith('copilot_asked', {
    from: 'starter',
    before: 0,
  });
  expect(track).toHaveBeenCalledWith('copilot_replied', {
    ok: true,
    stopped: false,
    tools: 1,
    seconds: 0,
  });
  expect(JSON.stringify(track.mock.calls)).not.toContain('summary');
});
