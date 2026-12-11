import { afterEach, describe, expect, it } from 'vitest';
import { testServer } from './test/server';

let server: ReturnType<typeof testServer>;
afterEach(() => server?.dispose());

/** Signs in with GitHub as `login` (GitHub user `id`), making the account. */
const githubSignIn = async (code: string, id: number, login: string) => {
  server.identities.set(code, { id, login, avatarUrl: null, email: null });
  const start = await server.fetch('/api/auth/github');
  const state = new URL(start.headers.get('location') ?? '').searchParams.get(
    'state'
  );
  await server.fetch(`/api/auth/callback/github?code=${code}&state=${state}`);
};

const account = async () => (await server.fetch('/api/account')).json();

describe('whether a GitHub account’s page is live', () => {
  it('is not live without a resume gist, so nothing sends them to a 404', async () => {
    server = testServer();
    await githubSignIn('c1', 7, 'newcomer');
    expect(await account()).toMatchObject({
      username: 'newcomer',
      source: 'gist',
      public: false,
    });
  });

  it('is live once GitHub has the gist, found on first ask', async () => {
    server = testServer();
    await githubSignIn('c2', 5, 'ghosty');
    expect(await account()).toMatchObject({
      username: 'ghosty',
      source: 'gist',
      public: true,
    });
  });

  it('becomes live when a gist appears', async () => {
    server = testServer();
    await githubSignIn('c3', 8, 'later');
    expect((await account()).public).toBe(false);
    server.github.state.users.set('later', {
      id: 8,
      gists: [
        { id: 'g8', files: { 'resume.json': '{"basics":{"name":"Later"}}' } },
      ],
    });
    expect((await account()).public).toBe(true);
  });
});
