import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SignInPage } from './SignInPage';
import { SignUpPage } from './SignUpPage';

const track = vi.fn();
vi.mock('@repo/posthog/browser', () => ({
  track: (...args: unknown[]) => track(...args),
}));

// The API client keeps the first fetch it is given: one stub, its answer
// set per test.
let hint = 'no-account';
vi.stubGlobal(
  'fetch',
  vi.fn(async () =>
    Response.json({ _tag: 'InvalidCredentials', hint }, { status: 401 })
  )
);
const refuse = (next: string) => {
  hint = next;
};

afterEach(() => {
  track.mockClear();
  sessionStorage.clear();
});

const signIn = async (email: string) => {
  const view = render(
    <SignInPage signUpLink={null} signUpHref="/signup?next=%2Fjobs" />
  );
  fireEvent.change(screen.getByLabelText(/Email/), {
    target: { value: email },
  });
  fireEvent.change(screen.getByLabelText(/Password/), {
    target: { value: 'whatever!!' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  await screen.findByRole('alert');
  return view;
};

describe('an email with no account', () => {
  it('offers to create one with it, and carries the email to the form', async () => {
    refuse('no-account');
    const view = await signIn('new@x.io');
    const create = screen.getByRole('link', {
      name: 'Create an account with new@x.io',
    });
    expect(create).toHaveAttribute('href', '/signup?next=%2Fjobs');
    create.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(create);
    expect(track).toHaveBeenCalledWith('sign_up_from_sign_in', {});
    view.unmount();

    render(<SignUpPage signInLink={null} />);
    expect(screen.getByLabelText(/Email/)).toHaveValue('new@x.io');
    // Taken once: a later visit starts empty.
    expect(sessionStorage.getItem('jr-signup-email')).toBeNull();
  });

  it('offers nothing for other refusals', async () => {
    refuse('password');
    await signIn('known@x.io');
    expect(
      screen.queryByRole('link', { name: /Create an account with/ })
    ).toBeNull();
  });
});
