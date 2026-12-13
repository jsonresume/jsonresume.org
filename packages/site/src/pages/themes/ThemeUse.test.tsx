// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ThemeSummary } from '@repo/domain';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeUse } from './ThemeUse';

const signedIn = vi.fn(() => false);
vi.mock('@repo/api-client/hints', () => ({
  useSignedInHint: () => signedIn(),
}));
vi.mock('./UseTheme', () => ({
  UseTheme: () => <button type="button">Use Elegant</button>,
}));
const track = vi.fn();
vi.mock('@repo/posthog/browser', () => ({
  trackLeaving: (...args: unknown[]) => track(...args),
}));

const theme = { slug: 'elegant', name: 'Elegant' } as ThemeSummary;
beforeEach(() => track.mockClear());
afterEach(cleanup);

describe('ThemeUse', () => {
  it('offers a signed-out visitor a start, and sign-in back to the theme', () => {
    render(<ThemeUse theme={theme} />);
    const start = screen.getByRole('link', {
      name: 'Start your resume in Elegant',
    });
    expect(start.getAttribute('href')).toBe('/start?theme=elegant');
    expect(
      screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')
    ).toBe('/signin?next=%2Fthemes%2Felegant');
    expect(screen.queryByRole('link', { name: 'Open the editor' })).toBeNull();
    fireEvent.click(screen.getByRole('link', { name: 'Sign in' }));
    expect(track).toHaveBeenCalledWith('theme_use_action', {
      action: 'signin',
      theme: 'elegant',
    });
  });

  it('offers a signed-in visitor one click and the editor', () => {
    signedIn.mockReturnValue(true);
    render(<ThemeUse theme={theme} />);
    expect(screen.getByRole('button', { name: 'Use Elegant' })).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Open the editor' }).getAttribute('href')
    ).toBe('/dashboard/editor');
    expect(screen.queryByRole('link', { name: 'Sign in' })).toBeNull();
  });
});
