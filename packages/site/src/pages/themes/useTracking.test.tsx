// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { themeUseClicks } from './useTracking';

const track = vi.fn();
vi.mock('@repo/posthog/browser', () => ({
  trackLeaving: (...args: unknown[]) => track(...args),
}));
afterEach(cleanup);

it('tracks the way to a theme taken, and the snippet only when copied', () => {
  render(
    <section onClickCapture={themeUseClicks('elegant')}>
      <a href="/start?theme=elegant" data-action="start">
        Start one
      </a>
      <div data-action="copy-meta">
        <pre>{'"meta": {}'}</pre>
        <button type="button">Copy</button>
      </div>
    </section>
  );
  fireEvent.click(screen.getByRole('link', { name: 'Start one' }));
  fireEvent.click(screen.getByText(/meta/));
  fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
  expect(track.mock.calls).toEqual([
    ['theme_use_action', { action: 'start', theme: 'elegant' }],
    ['theme_use_action', { action: 'copy-meta', theme: 'elegant' }],
  ]);
});
