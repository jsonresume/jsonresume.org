import { afterEach, describe, expect, it } from 'vitest';
import { testServer } from './test/server';

let server: ReturnType<typeof testServer>;
afterEach(() => server?.dispose());

describe('GitHub sign-in callback', () => {
  it('says a sign-in cancelled on GitHub was cancelled, not expired', async () => {
    server = testServer();
    const cancelled = await server.fetch(
      '/api/auth/callback/github?error=access_denied&state=nope'
    );
    expect(cancelled.headers.get('location')).toBe(
      '/signin?error=github-cancelled'
    );
    const stale = await server.fetch(
      '/api/auth/callback/github?code=c1&state=nope'
    );
    expect(stale.headers.get('location')).toBe('/signin?error=github-expired');
  });
});
