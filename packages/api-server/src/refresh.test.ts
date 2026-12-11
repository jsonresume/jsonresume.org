import { createHash } from 'node:crypto';
import { afterEach, expect, it } from 'vitest';
import { testServer } from './test/server';

let server: ReturnType<typeof testServer>;
afterEach(() => server?.dispose());

const redirect_uri = 'https://chatgpt.com/connector_platform_oauth_redirect';
const verifier = 'a-long-random-verifier-string-for-pkce-0123456789';

/** A self-registered MCP client signed in for ada: its first token pair. */
const signedIn = async () => {
  server = testServer();
  const registered = await server.post('/api/oauth/register', {
    client_name: 'Codex',
    redirect_uris: [redirect_uri],
  });
  const { client_id } = await registered.json();
  await server.post('/api/auth/signup', {
    email: 'ada@example.com',
    password: 'correct horse battery',
    username: 'ada',
  });
  const decided = await server.post('/api/oauth/decide', {
    client_id,
    redirect_uri,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    approve: true,
  });
  const code =
    new URL((await decided.json()).redirect).searchParams.get('code') ?? '';
  const first = await token({
    grant_type: 'authorization_code',
    code,
    client_id,
    redirect_uri,
    code_verifier: verifier,
  });
  return { client_id, first: await first.json() };
};

const token = (form: Record<string, string>) =>
  server.fetch('/api/oauth/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(form).toString(),
  });

const refresh = (refresh_token: string, client_id: string) =>
  token({ grant_type: 'refresh_token', refresh_token, client_id });

/** Pairs whose refresh token still has days to run. */
const lasting = async () => {
  const [row] = await server.sql`
    SELECT count(*)::int AS n FROM app.oauth_tokens
    WHERE refresh_expires_at > now() + interval '1 day'`;
  return row?.['n'];
};

/** As if every pair was made ten minutes ago, past the two-minute window. */
const later = () =>
  server.sql`
    UPDATE app.oauth_tokens SET created_at = created_at - interval '10 minutes',
      refresh_expires_at = least(refresh_expires_at,
        CASE WHEN refresh_expires_at < now() + interval '1 day'
          THEN now() - interval '1 second' ELSE refresh_expires_at END)`;

it('keeps a replaced refresh token working until the new one is used', async () => {
  const { client_id, first } = await signedIn();
  const second = await (await refresh(first.refresh_token, client_id)).json();
  expect(second.access_token).toMatch(/^jro_/);

  // The client lost the new token (Codex sent the old one for days).
  await later();
  const again = await refresh(first.refresh_token, client_id);
  expect(again.status).toBe(200);
  const third = await again.json();
  // The pair it got last time is retired; one lasting pair, not one per try.
  expect(await lasting()).toBe(1);
  await later();
  expect((await refresh(second.refresh_token, client_id)).status).toBe(400);

  // Using the newest token is what retires the old one.
  expect((await refresh(third.refresh_token, client_id)).status).toBe(200);
  await later();
  const stale = await refresh(first.refresh_token, client_id);
  expect(stale.status).toBe(400);
  expect((await stale.json()).error_description).toMatch(/newest one/);
  expect(
    (await (await refresh('jrr_not-a-token', client_id)).json())
      .error_description
  ).toMatch(/is unknown$/);
});

it('gives two sessions refreshing at once a pair each', async () => {
  const { client_id, first } = await signedIn();
  const a = await (await refresh(first.refresh_token, client_id)).json();
  const b = await (await refresh(first.refresh_token, client_id)).json();
  await later();
  expect((await refresh(a.refresh_token, client_id)).status).toBe(200);
  expect((await refresh(b.refresh_token, client_id)).status).toBe(200);
});

it('revokes what a replaced refresh token would still get', async () => {
  const { client_id, first } = await signedIn();
  await refresh(first.refresh_token, client_id);
  await server.fetch('/api/oauth/revoke', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      token: first.refresh_token,
      client_id,
    }).toString(),
  });
  expect(await lasting()).toBe(0);
  expect((await refresh(first.refresh_token, client_id)).status).toBe(400);
});
