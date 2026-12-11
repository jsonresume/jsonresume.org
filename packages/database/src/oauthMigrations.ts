import { Effect } from 'effect';
import { SqlClient } from 'effect/sql';

/** Sign-in for apps (@repo/accounts OAuth) after the first tables. */
export const oauthMigrations: Record<
  string,
  Effect.Effect<void, unknown, SqlClient.SqlClient>
> = {
  // The refresh token a pair replaced keeps working until the pair's own is
  // used: a client that never stored the new one isn't signed out for good.
  '39_oauth_prior_refresh': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`ALTER TABLE app.oauth_tokens ADD COLUMN IF NOT EXISTS prior_refresh_hash text`;
    yield* sql`
      CREATE INDEX IF NOT EXISTS oauth_tokens_prior ON app.oauth_tokens (prior_refresh_hash)
        WHERE prior_refresh_hash IS NOT NULL
    `;
  }),
};
