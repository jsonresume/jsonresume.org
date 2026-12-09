import { RegistryProvider } from '@effect/atom-react';
import { Account, type ApiKey, type Connection } from '@repo/api';
import {
  accountAtom,
  apiKeysAtom,
  connectionsAtom,
  currentResumeAtom,
} from '@repo/api-client';
import { fireEvent, render, screen } from '@testing-library/react';
import { AsyncResult } from 'effect/reactivity';
import { beforeEach, expect, it, vi } from 'vitest';
import { AgentInvite } from './overview/AgentInvite';

const track = vi.fn();
const trackLeaving = vi.fn();
vi.mock('@repo/posthog/browser', () => ({
  track: (...args: unknown[]) => track(...args),
  trackLeaving: (...args: unknown[]) => trackLeaving(...args),
}));

const account = (
  over: Partial<ConstructorParameters<typeof Account>[0]> = {}
) =>
  new Account({
    username: 'ada',
    path: '/@ada',
    public: true,
    pagePrivate: false,
    email: 'ada@example.com',
    emailVerified: true,
    github: null,
    source: 'stored',
    hasStoredResume: true,
    emailDelivery: true,
    gistWrite: false,
    ...over,
  });

const written = {
  basics: { name: 'Ada Lovelace' },
  work: [{ name: 'Analytical Engines', position: 'Programmer' }],
};
const key: ApiKey = {
  id: 'k1',
  name: 'laptop',
  prefix: 'jr_ab',
  createdAt: '2026-12-01T00:00:00Z',
  lastUsedAt: null,
};
const claude: Connection = {
  clientId: 'c1',
  name: 'Claude',
  scopes: ['mcp'],
  connectedAt: '2026-12-01T00:00:00Z',
  lastUsedAt: null,
  changes: 0,
  lastChangeAt: null,
};

const show = ({
  resume = written as unknown,
  keys = [] as ReadonlyArray<ApiKey>,
  connections = [] as ReadonlyArray<Connection>,
  owner = account(),
} = {}) =>
  render(
    <RegistryProvider
      initialValues={[
        [accountAtom, AsyncResult.success(owner)],
        [
          currentResumeAtom,
          AsyncResult.success({
            resume,
            source: 'stored',
            github: null,
            gistWrite: false,
          }),
        ],
        [apiKeysAtom, AsyncResult.success(keys)],
        [connectionsAtom, AsyncResult.success(connections)],
      ]}
    >
      <AgentInvite />
    </RegistryProvider>
  );

const title = 'Use your resume from ChatGPT, Claude or Cursor';

beforeEach(() => {
  track.mockClear();
  trackLeaving.mockClear();
  localStorage.clear();
});

it('invites an account with a resume and nothing connected, and counts it', () => {
  show();
  expect(screen.getByText(title)).toBeTruthy();
  expect(track).toHaveBeenCalledWith('agent_invite_shown', {});
  const connect = screen.getByRole('link', { name: 'Connect an assistant' });
  expect(connect.getAttribute('href')).toBe('/mcp');
  fireEvent.click(connect);
  expect(trackLeaving).toHaveBeenCalledWith('agent_invite_clicked', {
    action: 'connect',
  });
});

it('stays away until the page is live, without a resume, or once something is connected', () => {
  show({ owner: account({ emailVerified: false }) });
  show({ owner: account({ public: false }) });
  show({ owner: account({ pagePrivate: true }) });
  show({ resume: { basics: { name: '' } } });
  show({ connections: [claude] });
  show({ keys: [key] });
  expect(screen.queryByText(title)).toBeNull();
  expect(track).not.toHaveBeenCalled();
});

it('Not now hides it, and it stays hidden next time', () => {
  const first = show();
  fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
  expect(screen.queryByText(title)).toBeNull();
  expect(track).toHaveBeenCalledWith('agent_invite_clicked', {
    action: 'dismiss',
  });
  first.unmount();
  show();
  expect(screen.queryByText(title)).toBeNull();
});
