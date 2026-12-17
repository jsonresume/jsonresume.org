import { RegistryProvider } from '@effect/atom-react';
import { Account } from '@repo/api';
import { accountAtom } from '@repo/api-client';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { AsyncResult } from 'effect/reactivity';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Notices } from './Notices';

vi.mock('@repo/posthog/browser', () => ({ track: vi.fn() }));

const fields = {
  username: 'ada',
  path: '/@ada',
  public: false,
  pagePrivate: false,
  email: 'ada@example.com',
  emailVerified: false,
  github: null,
  source: 'stored' as const,
  hasStoredResume: true,
  emailDelivery: true,
  gistWrite: false,
};

// One fetch for the file: the HTTP client keeps the first it is given.
let server: { verified: boolean; offline: boolean } = {
  verified: false,
  offline: false,
};
const fetch = vi.fn((input: string | URL | Request) =>
  server.offline
    ? Promise.reject(new TypeError('Failed to fetch'))
    : Promise.resolve(
        String(input).endsWith('/api/account')
          ? Response.json({
              ...fields,
              public: server.verified,
              emailVerified: server.verified,
            })
          : new Response(null, { status: 404 })
      )
);
vi.stubGlobal('fetch', fetch);

beforeEach(() => {
  server = { verified: false, offline: false };
  fetch.mockClear();
});
afterEach(() => vi.restoreAllMocks());

const show = (account: Account) =>
  render(
    <RegistryProvider
      initialValues={[[accountAtom, AsyncResult.success(account)]]}
    >
      <Notices />
    </RegistryProvider>
  );

/** The tab comes back a minute later. */
const comeBack = () =>
  act(async () => {
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 60_000);
    fireEvent.focus(window);
  });

it('checks again when the tab comes back, and says the email is confirmed', async () => {
  show(new Account(fields));
  expect(screen.getByText('Confirm your email to go live')).toBeInTheDocument();
  // Back at once: no check.
  const atLoad = fetch.mock.calls.length;
  fireEvent.focus(window);
  expect(fetch).toHaveBeenCalledTimes(atLoad);
  // The link is opened on a phone meanwhile.
  server.verified = true;
  await comeBack();
  expect(
    await screen.findByText('Email confirmed. Your page is live.')
  ).toBeInTheDocument();
  expect(screen.queryByText('Confirm your email to go live')).toBeNull();
});

it('keeps what it showed when the check fails (offline)', async () => {
  show(new Account(fields));
  server.offline = true;
  await comeBack();
  await act(() => new Promise((done) => setTimeout(done, 20)));
  expect(screen.getByText('Confirm your email to go live')).toBeInTheDocument();
});

it('checks nothing once the email is confirmed', async () => {
  show(new Account({ ...fields, public: true, emailVerified: true }));
  const atLoad = fetch.mock.calls.length;
  await comeBack();
  expect(fetch).toHaveBeenCalledTimes(atLoad);
  expect(screen.queryByText(/Email confirmed/)).toBeNull();
});
