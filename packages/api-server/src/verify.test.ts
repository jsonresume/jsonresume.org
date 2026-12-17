import { afterEach, describe, expect, it } from 'vitest';
import { testServer } from './test/server';

let server: ReturnType<typeof testServer>;
afterEach(() => server?.dispose());

const ada = {
  email: 'ada@example.com',
  password: 'correct horse battery',
  username: 'ada',
};
const linkIn = (text = '') => /token=([\w-]+)/.exec(text)?.[1];

describe('the email confirmation link', () => {
  it('sends an account with no resume yet to the editor', async () => {
    server = testServer();
    await server.post('/api/auth/signup', ada);
    const token = linkIn(server.mail[0]?.text);
    const verify = await server.fetch(`/api/auth/verify?token=${token}`);
    expect(verify.headers.get('location')).toBe('/dashboard/editor?verified=1');
  });

  it('sends one with a resume to the overview, and a used link to expired', async () => {
    server = testServer();
    await server.post('/api/auth/signup', ada);
    await server.fetch('/api/account/resume', {
      method: 'PUT',
      body: JSON.stringify({ resume: { basics: { name: 'Ada' } } }),
    });
    const token = linkIn(server.mail[0]?.text);
    const verify = await server.fetch(`/api/auth/verify?token=${token}`);
    expect(verify.headers.get('location')).toBe('/dashboard?verified=1');
    const again = await server.fetch(`/api/auth/verify?token=${token}`);
    expect(again.headers.get('location')).toBe('/dashboard?verified=expired');
  });

  it('says whether asking again sent it, was refused, or was too often', async () => {
    server = testServer();
    await server.post('/api/auth/signup', ada);
    const again = async () =>
      (await server.post('/api/auth/verify/resend', {})).json();
    expect(await again()).toEqual({ status: 'sent' });
    server.refuse.add(ada.email);
    expect(await again()).toEqual({ status: 'refused' });
    await again();
    await again();
    await again();
    expect(await again()).toEqual({ status: 'later' });
  });

  it('signs in whoever opens it where nobody is signed in', async () => {
    server = testServer();
    await server.post('/api/auth/signup', ada);
    const token = linkIn(server.mail[0]?.text);
    server.jar.clear(); // another device: the phone's mail app
    const verify = await server.fetch(`/api/auth/verify?token=${token}`);
    expect(verify.headers.get('location')).toBe('/dashboard/editor?verified=1');
    const me = await (await server.fetch('/api/auth/session')).json();
    expect(me).toMatchObject({ username: 'ada' });
  });

  it('keeps another account signed in where it is opened', async () => {
    server = testServer();
    await server.post('/api/auth/signup', ada);
    const token = linkIn(server.mail[0]?.text);
    await server.post('/api/auth/signup', {
      ...ada,
      email: 'bea@example.com',
      username: 'bea',
    });
    await server.fetch(`/api/auth/verify?token=${token}`);
    const me = await (await server.fetch('/api/auth/session')).json();
    expect(me).toMatchObject({ username: 'bea' });
  });
});
