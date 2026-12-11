import { Clock, Effect } from 'effect';
import type { SqlClient } from 'effect/sql';
import { hashToken, newToken } from './crypto';
import type { clientQueries } from './oauthClients';
import * as O from './oauthUris';

/**
 * Tokens for a client: from a code, from a refresh token, and revoked. Each
 * grant also says whose tokens they are, for an OpenID Connect ID token.
 */
export const tokenQueries = (
  sql: SqlClient.SqlClient,
  clients: ReturnType<typeof clientQueries>
) => {
  const at = (ms: number) =>
    Effect.map(Clock.currentTimeMillis, (now) => new Date(now + ms));

  const issueTokens = (
    clientId: string,
    userId: string,
    scope: string,
    nonce: string | null = null,
    prior: string | null = null
  ) =>
    Effect.gen(function* () {
      const access = `jro_${newToken()}`;
      const refresh = `jrr_${newToken()}`;
      yield* sql`
        INSERT INTO app.oauth_tokens (client_id, user_id, access_hash, refresh_hash, scope,
                                      access_expires_at, refresh_expires_at, prior_refresh_hash)
        VALUES (${clientId}, ${userId}, ${hashToken(access)}, ${hashToken(
        refresh
      )}, ${scope},
                ${yield* at(O.ACCESS_TTL)}, ${yield* at(
        O.REFRESH_TTL
      )}, ${prior})
      `.pipe(Effect.orDie);
      return {
        tokens: {
          access_token: access,
          token_type: 'Bearer',
          expires_in: O.ACCESS_TTL / 1000,
          refresh_token: refresh,
          scope,
        },
        grant: { clientId, userId, scope, nonce },
      };
    });

  const exchangeCode = Effect.fn('OAuth.exchangeCode')(function* (input: {
    code: string;
    clientId: string;
    secret: string | undefined;
    redirectUri: string;
    verifier: string | undefined;
  }) {
    const client = yield* clients.authenticateClient(
      input.clientId,
      input.secret
    );
    const [row] = yield* sql<{
      client_id: string;
      user_id: string;
      redirect_uri: string;
      code_challenge: string | null;
      scope: string;
      nonce: string | null;
    }>`
      DELETE FROM app.oauth_codes WHERE code_hash = ${hashToken(
        input.code
      )} AND expires_at > now()
      RETURNING client_id, user_id, redirect_uri, code_challenge, scope, nonce
    `.pipe(Effect.orDie);
    const invalid = O.fail(
      'invalid_grant',
      'The code is unknown, used or expired'
    );
    if (
      !row ||
      row.client_id !== client.id ||
      row.redirect_uri !== input.redirectUri
    ) {
      return yield* invalid;
    }
    if (row.code_challenge !== null) {
      if (!input.verifier || !O.pkceMatches(input.verifier, row.code_challenge))
        return yield* invalid;
    }
    return yield* issueTokens(row.client_id, row.user_id, row.scope, row.nonce);
  });

  /**
   * A refresh token gets a new pair. The used one works for REFRESH_REUSE
   * more (never longer than it had), and its access token until it expires.
   * Pairs past both expiries are cleared then.
   *
   * The new pair also remembers the token that got it, which keeps working
   * until the new pair's own is used (as Cloudflare's provider does): Codex
   * and others sometimes lose the new token and send the old one for days,
   * and strict single use signed them out for good. Using a remembered token
   * again retires the pair it got last time, unless that pair is from a
   * refresh REFRESH_REUSE ago or less (two sessions refreshing at once).
   */
  const refresh = Effect.fn('OAuth.refresh')(function* (
    token: string,
    clientId: string,
    secret: string | undefined
  ) {
    const client = yield* clients.authenticateClient(clientId, secret);
    const hash = hashToken(token);
    const reuse = yield* at(O.REFRESH_REUSE);
    const recent = yield* at(-O.REFRESH_REUSE);
    const [row] = yield* sql<{
      client_id: string;
      user_id: string;
      scope: string;
    }>`
      UPDATE app.oauth_tokens
      SET refresh_expires_at = CASE
            WHEN refresh_hash = ${hash} OR created_at < ${recent}
            THEN least(refresh_expires_at, ${reuse})
            ELSE refresh_expires_at END,
          prior_refresh_hash = NULL
      WHERE (refresh_hash = ${hash} OR prior_refresh_hash = ${hash})
        AND refresh_expires_at > now() AND client_id = ${client.id}
      RETURNING client_id, user_id, scope
    `.pipe(Effect.orDie);
    if (!row) {
      // A token past its window still has its row until the next clean-up:
      // the client kept an old one, which tells it apart from a bad token.
      const [spent] = yield* sql`
        SELECT 1 FROM app.oauth_tokens
        WHERE refresh_hash = ${hashToken(token)} AND client_id = ${client.id}
      `.pipe(Effect.orDie);
      return yield* O.fail(
        'invalid_grant',
        spent
          ? 'The refresh token was replaced or has expired: use the newest one, or sign in again'
          : 'The refresh token is unknown'
      );
    }
    yield* sql`
      DELETE FROM app.oauth_tokens WHERE client_id = ${row.client_id} AND user_id = ${row.user_id}
        AND access_expires_at < now() AND refresh_expires_at < now()
    `.pipe(Effect.orDie);
    return yield* issueTokens(
      row.client_id,
      row.user_id,
      row.scope,
      null,
      hash
    );
  });

  /**
   * RFC 7009: an access or refresh token (and its pair) stops working, and
   * so does the pair a remembered refresh token would still get.
   */
  const revoke = Effect.fn('OAuth.revoke')(function* (
    token: string,
    clientId: string,
    secret: string | undefined
  ) {
    const client = yield* clients.authenticateClient(clientId, secret);
    const hash = hashToken(token);
    yield* sql`
      DELETE FROM app.oauth_tokens
      WHERE client_id = ${client.id}
        AND (access_hash = ${hash} OR refresh_hash = ${hash} OR prior_refresh_hash = ${hash})
    `.pipe(Effect.orDie);
  });

  return { exchangeCode, refresh, revoke };
};
