import { RegistryProvider } from '@effect/atom-react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DeleteAccount } from './DeleteAccount';

// Its own file: the API client keeps the first fetch it is given.
afterEach(() => vi.unstubAllGlobals());

describe('keeping a gist page private instead of deleting', () => {
  it('makes the page private in one click and says so', async () => {
    const fetch = vi.fn(async () =>
      Response.json(
        { hidden: [], pagePrivate: true },
        { headers: { 'content-type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', fetch);
    render(
      <RegistryProvider>
        <DeleteAccount username="ada" fromGist />
      </RegistryProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Delete my account' }));
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Keep my page private instead' })
      );
    });
    const [, init] = fetch.mock.calls[0] as unknown as [
      string,
      { body: string }
    ];
    expect(JSON.parse(init.body)).toEqual({ pagePrivate: true });
    expect(screen.getByText(/your page is private/)).toBeInTheDocument();
  });

  it('warns that deleting makes a private gist page public again', () => {
    render(
      <RegistryProvider>
        <DeleteAccount username="ada" fromGist pagePrivate />
      </RegistryProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Delete my account' }));
    expect(screen.getByText(/makes it public again/)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Keep my page private instead' })
    ).toBeNull();
  });

  it('says nothing of gists for a resume saved here', () => {
    render(
      <RegistryProvider>
        <DeleteAccount username="ada" fromGist={false} />
      </RegistryProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Delete my account' }));
    expect(screen.queryByText(/stays up after you delete/)).toBeNull();
  });
});
