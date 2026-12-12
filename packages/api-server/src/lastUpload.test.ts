import { RESUME_LINES } from '@repo/resume-import/fixtures';
import { afterEach, describe, expect, it } from 'vitest';
import { testServer } from './test/server';

let server: ReturnType<typeof testServer>;
afterEach(() => server?.dispose());

const TEXT = RESUME_LINES.join('\n');
const ada = {
  email: 'ada@example.com',
  password: 'correct horse battery',
  username: 'ada',
};
const editor = async () => (await server.fetch('/api/editor/resume')).json();

describe('the resume someone uploaded but never saved', () => {
  it('opens in the editor of an empty account, until a resume is saved', async () => {
    server = testServer();
    await server.post('/api/auth/signup', ada);
    expect((await editor()).uploaded).toBeNull();

    expect((await server.post('/api/import', { text: TEXT })).status).toBe(200);
    const opened = await editor();
    expect(opened.resume).toBeNull();
    expect(opened.uploaded).toMatchObject({
      resume: { basics: { name: 'Ada Lovelace' } },
    });
    expect(Number.isNaN(Date.parse(opened.uploaded.at))).toBe(false);

    await server.fetch('/api/account/resume', {
      method: 'PUT',
      body: JSON.stringify({ resume: opened.uploaded.resume }),
    });
    expect((await editor()).uploaded).toBeNull();
  });

  it('is found from the cache when the same resume was read before', async () => {
    server = testServer();
    // Read once signed out, then uploaded again signed in: a cache hit,
    // whose row keeps no result of its own.
    await server.post('/api/import', { text: TEXT });
    await server.post('/api/auth/signup', ada);
    const again = await (
      await server.post('/api/import', { text: TEXT })
    ).json();
    expect(again.cached).toBe(true);
    expect((await editor()).uploaded).toMatchObject({
      resume: { basics: { name: 'Ada Lovelace' } },
    });
  });

  it('is never someone else’s', async () => {
    server = testServer();
    await server.post('/api/auth/signup', ada);
    await server.post('/api/import', { text: TEXT });
    await server.post('/api/auth/signout', {});
    server.jar.clear();
    await server.post('/api/auth/signup', {
      email: 'grace@example.com',
      password: 'correct horse battery',
      username: 'grace',
    });
    expect((await editor()).uploaded).toBeNull();
  });
});
