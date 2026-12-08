import { act, fireEvent, render, screen } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useNextHref } from './shared';
import { SignInPage } from './SignInPage';
import { SignUpPage } from './SignUpPage';

describe('SignInPage', () => {
  it('offers GitHub, then email and password, and keeps where to go next', () => {
    render(
      <SignInPage
        next="/dashboard/settings"
        signUpLink={<a href="/signup">Create an account</a>}
      />
    );
    expect(
      screen.getByRole('heading', { level: 1, name: 'Sign in' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Continue with GitHub/ })
    ).toHaveAttribute(
      'href',
      '/api/auth/github?intent=signin&next=%2Fdashboard%2Fsettings'
    );
    expect(screen.getByLabelText(/Email/)).toHaveAttribute('type', 'email');
    expect(screen.getByLabelText(/Password/)).toHaveAttribute(
      'autocomplete',
      'current-password'
    );
  });

  afterEach(() => vi.unstubAllGlobals());

  it('says why a sign-in was refused: here, a GitHub account', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json(
          { _tag: 'InvalidCredentials', hint: 'github' },
          { status: 401 }
        )
      )
    );
    render(<SignInPage signUpLink={null} />);
    fireEvent.change(screen.getByLabelText(/Email/), {
      target: { value: 'plain@x.io' },
    });
    fireEvent.change(screen.getByLabelText(/Password/), {
      target: { value: 'whatever!!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That account signs in with GitHub'
    );
  });

  it('explains a GitHub sign-in that came back with an error', () => {
    render(<SignInPage error="github-down" signUpLink={null} />);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'GitHub isn’t answering'
    );
  });
});

describe('prerendered account forms', () => {
  // Sent by the browser itself (before hydration, or without scripts), a
  // GET form put the password in the address and the server's logs.
  it('post, and keep submit off until the page hydrates', () => {
    for (const html of [
      renderToString(<SignInPage signUpLink={null} />),
      renderToString(<SignUpPage signInLink={null} />),
    ]) {
      expect(html).toContain('method="post"');
      const submit = html.match(/<button[^>]*type="submit"[^>]*>/)?.[0];
      expect(submit).toContain('disabled');
    }
  });
});

describe('a prerendered page, hydrated with ?next=', () => {
  // The prerendered HTML has no ?next=; hydration alone keeps that href.
  it('carries next on GitHub and on the link to the other form', async () => {
    const next = '/oauth/authorize?client_id=jrc_x';
    function Page() {
      const href = useNextHref('/signup', next);
      return (
        <SignInPage
          next={next}
          signUpLink={<a href={href}>Create an account</a>}
        />
      );
    }
    const container = document.createElement('div');
    container.innerHTML = renderToString(
      <SignInPage signUpLink={<a href="/signup">Create an account</a>} />
    );
    document.body.append(container);
    await act(async () => {
      hydrateRoot(container, <Page />, { onRecoverableError: () => {} });
    });
    const encoded = encodeURIComponent(next);
    expect(
      container.querySelector('a[href^="/api/auth/github"]')
    ).toHaveAttribute('href', `/api/auth/github?intent=signin&next=${encoded}`);
    expect(
      [...container.querySelectorAll('a')].find(
        (a) => a.textContent === 'Create an account'
      )
    ).toHaveAttribute('href', `/signup?next=${encoded}`);
    container.remove();
  });
});

describe('a prerendered sign-in page, hydrated with ?error=', () => {
  it('shows the error without a hydration mismatch', async () => {
    const container = document.createElement('div');
    container.innerHTML = renderToString(<SignInPage signUpLink={null} />);
    document.body.append(container);
    const mismatches: unknown[] = [];
    await act(async () => {
      hydrateRoot(
        container,
        <SignInPage error="github-expired" signUpLink={null} />,
        { onRecoverableError: (e) => mismatches.push(e) }
      );
    });
    expect(mismatches).toEqual([]);
    expect(container.querySelector('[role="alert"]')).toHaveTextContent(
      'took too long'
    );
    container.remove();
  });
});

describe('SignUpPage', () => {
  it('shows the page address and checks the username format as you type', () => {
    render(<SignUpPage signInLink={<a href="/signin">Sign in</a>} />);
    const username = screen.getByLabelText(/Username/);
    fireEvent.change(username, { target: { value: 'Ada-L' } });
    expect(username).toHaveValue('ada-l');
    expect(screen.getByText(/jsonresume.org\/@ada-l/)).toBeInTheDocument();
    fireEvent.change(username, { target: { value: 'ada--l' } });
    expect(screen.getByText(/single hyphens/)).toBeInTheDocument();
    // A name close to the one typed, so the fix is obvious. (Dots,
    // underscores and spaces become hyphens as they are typed.)
    fireEvent.change(username, { target: { value: 'jane!doe' } });
    expect(screen.getByText(/“jane-doe” would work/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Password/)).toHaveAttribute(
      'minlength',
      '10'
    );
  });

  it('says the resume from /start is kept while you sign up', () => {
    render(
      <SignUpPage
        next="/dashboard/editor?start=1"
        signInLink={<a href="/signin">Sign in</a>}
      />
    );
    expect(screen.getByText(/Your resume is ready/)).toBeInTheDocument();
  });
});

describe('suggestUsername', () => {
  it('turns what was typed into a name that would work', async () => {
    const { suggestUsername } = await import('./shared');
    expect(suggestUsername('jane.doe')).toBe('jane-doe');
    expect(suggestUsername('Jane_Doe ')).toBe('jane-doe');
    expect(suggestUsername('--ada--l--')).toBe('ada-l');
    expect(suggestUsername('x'.repeat(45))).toBe('x'.repeat(39));
    expect(suggestUsername('a'.repeat(38) + '.b')).toBe('a'.repeat(38));
    expect(suggestUsername('...')).toBeUndefined();
  });
});

describe('safeNext', () => {
  it('keeps paths on this site and drops anything else', async () => {
    const { safeNext } = await import('./shared');
    expect(safeNext('/dashboard/resume', '/x')).toBe('/dashboard/resume');
    for (const bad of [
      'https://evil.example',
      '//evil.example',
      '/\\evil.example',
      undefined,
    ]) {
      expect(safeNext(bad, '/x')).toBe('/x');
    }
  });
});

describe('LocalHandoff', () => {
  it('knows apps waiting on this computer from those on the web', async () => {
    const { isLoopback } = await import('./LocalHandoff');
    expect(isLoopback('http://localhost:64899/callback?code=x')).toBe(true);
    expect(isLoopback('http://127.0.0.1:3000/cb')).toBe(true);
    expect(isLoopback('http://[::1]:3000/cb')).toBe(true);
    expect(isLoopback('https://claude.ai/api/mcp/auth_callback')).toBe(false);
    expect(isLoopback('myapp://callback')).toBe(false);
  });

  it('offers the link here, and to run it on the computer the app is on', async () => {
    const { LocalHandoff } = await import('./LocalHandoff');
    const redirect = 'http://localhost:64899/callback?code=abc&state=s';
    render(<LocalHandoff name="Claude Code" redirect={redirect} />);
    expect(screen.getByRole('link', { name: 'Continue' })).toHaveAttribute(
      'href',
      redirect
    );
    expect(screen.getByText(`curl '${redirect}'`)).toBeInTheDocument();
    expect(screen.getByText(/within 10 minutes/)).toBeInTheDocument();
  });
});
