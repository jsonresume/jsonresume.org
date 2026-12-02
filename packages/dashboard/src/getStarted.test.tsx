import { RegistryProvider } from '@effect/atom-react';
import { Account } from '@repo/api';
import { accountAtom, currentResumeAtom } from '@repo/api-client';
import { fireEvent, render, screen } from '@testing-library/react';
import { AsyncResult } from 'effect/reactivity';
import { expect, it, vi } from 'vitest';
import { GetStarted } from './overview/GetStarted';

const track = vi.fn();
vi.mock('@repo/posthog/browser', () => ({
  track: (...args: unknown[]) => track(...args),
}));

const account = new Account({
  username: 'ada',
  path: '/@ada',
  public: false,
  pagePrivate: false,
  email: 'ada@example.com',
  emailVerified: true,
  github: null,
  source: 'stored',
  hasStoredResume: false,
  emailDelivery: true,
  gistWrite: false,
});

it('tracks the steps left when shown, and which one is acted on', () => {
  render(
    <RegistryProvider
      initialValues={[
        [accountAtom, AsyncResult.success(account)],
        [
          currentResumeAtom,
          AsyncResult.success({
            resume: null,
            source: 'stored',
            github: null,
            gistWrite: false,
          }),
        ],
      ]}
    >
      <GetStarted url="https://jsonresume.org/@ada" />
    </RegistryProvider>
  );
  expect(track).toHaveBeenCalledWith('get_started_shown', {
    left: 'write,theme',
  });
  fireEvent.click(screen.getByRole('link', { name: 'Open the editor' }));
  expect(track).toHaveBeenCalledWith('get_started_clicked', { task: 'write' });
});
