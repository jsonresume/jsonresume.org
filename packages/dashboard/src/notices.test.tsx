import { RegistryProvider } from '@effect/atom-react';
import { Account } from '@repo/api';
import { accountAtom } from '@repo/api-client';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { AsyncResult } from 'effect/reactivity';
import { afterEach, expect, it, vi } from 'vitest';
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

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('reads the account again when the tab comes back, and says the email is confirmed', async () => {
  const fetch = vi.fn((input: string | URL | Request) =>
    Promise.resolve(
      String(input).endsWith('/api/account')
        ? Response.json({ ...fields, public: true, emailVerified: true })
        : new Response(null, { status: 404 })
    )
  );
  vi.stubGlobal('fetch', fetch);
  render(
    <RegistryProvider
      initialValues={[[accountAtom, AsyncResult.success(new Account(fields))]]}
    >
      <Notices />
    </RegistryProvider>
  );
  expect(screen.getByText('Confirm your email to go live')).toBeInTheDocument();
  const before = fetch.mock.calls.length;
  fireEvent.focus(window);
  expect(fetch).toHaveBeenCalledTimes(before);
  // Back a minute later, the link opened on another device meanwhile.
  vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 60_000);
  await act(async () => {
    fireEvent.focus(window);
  });
  expect(fetch).toHaveBeenCalledTimes(before + 1);
  expect(
    await screen.findByText('Email confirmed. Your page is live.')
  ).toBeInTheDocument();
  expect(screen.queryByText('Confirm your email to go live')).toBeNull();
});

it('reads nothing again once the email is confirmed', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  render(
    <RegistryProvider
      initialValues={[
        [
          accountAtom,
          AsyncResult.success(
            new Account({ ...fields, public: true, emailVerified: true })
          ),
        ],
      ]}
    >
      <Notices />
    </RegistryProvider>
  );
  vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 60_000);
  fireEvent.focus(window);
  expect(fetch).not.toHaveBeenCalled();
  expect(screen.queryByText(/Email confirmed/)).toBeNull();
});
