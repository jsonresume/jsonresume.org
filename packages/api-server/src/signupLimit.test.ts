import { afterEach, expect, it } from 'vitest';
import { testServer } from './test/server';

let server: ReturnType<typeof testServer>;
afterEach(() => server?.dispose());

it('refuses malformed usernames without spending sign-up attempts', async () => {
  server = testServer();
  const signUp = (username: string) =>
    server.post('/api/auth/signup', {
      email: 'ada@example.com',
      password: 'correct horse battery',
      username,
    });
  for (let i = 0; i < 12; i++) {
    const refused = await signUp('ada.lovelace');
    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({
      _tag: 'UsernameUnavailable',
      reason: 'invalid',
    });
  }
  expect((await signUp('ada-lovelace')).status).toBe(200);
});
