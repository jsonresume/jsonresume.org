import { RegistryProvider } from '@effect/atom-react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Account } from '@repo/api';
import { DeleteAccount } from './settings/DeleteAccount';
import { StoredCard } from './StoredCard';

afterEach(() => vi.unstubAllGlobals());

describe('deleting the account', () => {
  it('asks why, optionally, and sends the answer with the deletion', async () => {
    // Refused, so the page stays put and the request can be read.
    const fetch = vi.fn(async () =>
      Response.json(
        { _tag: 'ConfirmationMismatch' },
        { status: 400, headers: { 'content-type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', fetch);
    render(
      <RegistryProvider>
        <DeleteAccount username="ada" fromGist />
      </RegistryProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Delete my account' }));
    const why = screen.getByRole('combobox', {
      name: 'Why are you leaving? (optional)',
    });
    expect(why).toHaveValue('');
    // Deleting leaves a gist's page up: said before anything is chosen.
    expect(screen.getByText(/make the gist secret/)).toBeInTheDocument();
    fireEvent.change(why, { target: { value: 'private' } });
    fireEvent.change(
      screen.getByRole('textbox', { name: 'Type ada to confirm' }),
      {
        target: { value: 'ada' },
      }
    );
    const dialog = screen.getByRole('dialog');
    await act(async () => {
      fireEvent.click(
        [...dialog.querySelectorAll('button')].find(
          (b) => b.textContent === 'Delete my account'
        ) ?? dialog
      );
    });
    const [, init] = fetch.mock.calls[0] as unknown as [
      string,
      { body: string }
    ];
    expect(JSON.parse(init.body)).toEqual({
      confirm: 'ada',
      reason: 'private',
    });
  });
});

describe('the copy saved here', () => {
  const gistAccount = new Account({
    username: 'ada',
    path: '/@ada',
    public: true,
    pagePrivate: false,
    email: null,
    emailVerified: true,
    github: { login: 'ada', avatarUrl: null },
    source: 'gist',
    hasStoredResume: false,
    emailDelivery: true,
    gistWrite: true,
  });

  it('offers a page reading a gist a copy here, and says when there is nothing to copy', async () => {
    // Refused (the API client keeps the first fetch it is given, so the
    // request itself is checked in @repo/accounts, not here).
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json(
          { _tag: 'InvalidResume', message: 'Upload a resume first.' },
          { status: 400, headers: { 'content-type': 'application/json' } }
        )
      )
    );
    render(
      <RegistryProvider>
        <StoredCard account={gistAccount} />
      </RegistryProvider>
    );
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', {
          name: 'Keep a copy here instead of the gist',
        })
      );
    });
    expect(
      await screen.findByText(/Your gist has no resume we can copy/)
    ).toBeInTheDocument();
  });
});
