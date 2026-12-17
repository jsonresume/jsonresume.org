import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SignInPage } from './SignInPage';
import { SignUpPage } from './SignUpPage';

const track = vi.fn();
const trackLeaving = vi.fn();
vi.mock('@repo/posthog/browser', () => ({
  track: (...args: unknown[]) => track(...args),
  trackLeaving: (...args: unknown[]) => trackLeaving(...args),
}));

// The API client keeps the first fetch it is given: one stub, its answer
// set per test.
let hint = 'no-account';
const sent: unknown[] = [];
vi.stubGlobal(
  'fetch',
  vi.fn(async (...[input, init]: Parameters<typeof fetch>) => {
    if (
      String(input instanceof Request ? input.url : input).includes(
        '/password/forgot'
      )
    ) {
      sent.push(
        JSON.parse(
          String(
            init?.body ?? (input instanceof Request ? await input.text() : '{}')
          )
        )
      );
      return new Response(null, { status: 204 });
    }
    return Response.json({ _tag: 'InvalidCredentials', hint }, { status: 401 });
  })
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
    expect(trackLeaving).toHaveBeenCalledWith('sign_up_from_sign_in', {});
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

describe('a wrong password', () => {
  it('sends the reset link for the email typed, in one click', async () => {
    refuse('password');
    await signIn('known@x.io');
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Email me a link to set a new password',
      })
    );
    expect(
      await screen.findByText(
        /If an account uses known@x\.io, a link is on its way/
      )
    ).toBeInTheDocument();
    expect(sent).toEqual([{ email: 'known@x.io' }]);
    expect(track).toHaveBeenCalledWith('sign_in_reset_sent', { ok: true });
  });

  it('names GitHub when an email for a GitHub-only account brought them', () => {
    render(<SignInPage signUpLink={null} next="/dashboard?via=github" />);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Your account signs in with GitHub: use Continue with GitHub.'
    );
  });

  it('says the email is confirmed when the confirm link brought them', () => {
    render(<SignInPage signUpLink={null} next="/dashboard?verified=1" />);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Your email is confirmed. If you signed up on another device or browser, go back to it: you’re still signed in there. Or sign in here.'
    );
  });
});

describe('leaving for GitHub', () => {
  it('sends github_auth_started as the page goes', () => {
    render(<SignInPage signUpLink={null} signUpHref="/signup" />);
    const github = screen.getByRole('link', { name: /GitHub/ });
    github.addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(github);
    expect(trackLeaving).toHaveBeenCalledWith(
      'github_auth_started',
      expect.objectContaining({ intent: 'signin' })
    );
    expect(track).not.toHaveBeenCalledWith(
      'github_auth_started',
      expect.anything()
    );
  });
});
