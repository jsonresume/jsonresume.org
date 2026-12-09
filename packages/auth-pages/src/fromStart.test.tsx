import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const track = vi.fn();
vi.mock('@repo/posthog/browser', () => ({
  track: (...args: unknown[]) => track(...args),
  trackLeaving: (...args: unknown[]) => track(...args),
}));
import { usernameFromName } from './fromStart';
import { SignUpPage } from './SignUpPage';

const draft = (basics: Record<string, unknown>) =>
  localStorage.setItem(
    'jr-start-draft',
    JSON.stringify({ resume: { basics }, at: Date.now() })
  );

afterEach(() => {
  localStorage.clear();
  track.mockClear();
});

describe('a username from a name', () => {
  it.each([
    ['Ada Lovelace', 'ada-lovelace'],
    ["Zoë O'Brien", 'zoe-obrien'],
    ['  José  María  López ', 'jose-maria-lopez'],
    ['Dr. A. B. Smith, PhD', 'dr-a-b-smith-phd'],
    ['李雷', undefined],
    ['X', undefined],
    ['a'.repeat(60), 'a'.repeat(39)],
  ])('%s → %s', (name, username) => {
    expect(usernameFromName(name)).toBe(username);
  });
});

describe('sign-up after Save it on /start', () => {
  it('fills the username and email the resume already has', async () => {
    draft({ name: 'Ada Lovelace', email: 'ada@example.com' });
    render(<SignUpPage next="/dashboard/editor?start=1" signInLink={null} />);
    await waitFor(() =>
      expect(screen.getByLabelText(/Username/)).toHaveValue('ada-lovelace')
    );
    expect(screen.getByLabelText(/Email/)).toHaveValue('ada@example.com');
    expect(screen.getByLabelText(/Password/)).toHaveValue('');
    expect(screen.getByText(/jsonresume.org\/@ada-lovelace/)).toBeTruthy();
    expect(track).toHaveBeenCalledWith('sign_up_prefilled', {
      username: true,
      email: true,
    });
  });

  it('leaves the form empty when not from /start, or with no usable email', async () => {
    draft({ name: 'Ada Lovelace', email: 'not an email' });
    const { unmount } = render(<SignUpPage signInLink={null} />);
    await new Promise((done) => setTimeout(done, 20));
    expect(screen.getByLabelText(/Username/)).toHaveValue('');
    unmount();
    render(<SignUpPage next="/dashboard/editor?start=1" signInLink={null} />);
    await waitFor(() =>
      expect(screen.getByLabelText(/Username/)).toHaveValue('ada-lovelace')
    );
    expect(screen.getByLabelText(/Email/)).toHaveValue('');
  });
});
