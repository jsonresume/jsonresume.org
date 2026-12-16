import { afterEach, expect, it, vi } from 'vitest';
import { confirmLeave } from './leave';

const track = vi.fn();
vi.mock('@repo/posthog/browser', () => ({
  track: (...args: unknown[]) => track(...args),
}));
afterEach(() => {
  track.mockClear();
  vi.unstubAllGlobals();
});

it('leaves when the person agrees, and tracks where to', () => {
  vi.stubGlobal('window', { confirm: () => true });
  expect(confirmLeave('/dashboard/resume')).toBe(true);
  expect(track).toHaveBeenCalledWith('editor_leave_prompt', {
    leave: true,
    to: '/dashboard/resume',
  });
});

it('stays when the person cancels, and never tracks a username', () => {
  vi.stubGlobal('window', { confirm: () => false });
  expect(confirmLeave('/@ada/themes')).toBe(false);
  expect(track).toHaveBeenCalledWith('editor_leave_prompt', {
    leave: false,
    to: '/@user/themes',
  });
});

it('has nothing to lose on a blank or example start no one has touched', async () => {
  const { blankResume, isUntouchedStart } = await import('./Start');
  expect(isUntouchedStart(blankResume())).toBe(true);
  expect(isUntouchedStart({ basics: { name: 'Ada' } })).toBe(false);
  expect(isUntouchedStart(null)).toBe(false);
});
