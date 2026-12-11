import { UsernameUnavailable } from '@repo/api';
import { jsonbText } from '@repo/database';
import { Effect } from 'effect';
import { SqlClient, type SqlError } from 'effect/sql';
import type { UserRecord } from './store';

/**
 * The account changes that touch several tables at once (a new password,
 * deleting the account, renaming it), each in one transaction; and reading
 * its resumes.
 */
export const accountChanges = (
  nameTaken: (username: string) => Effect.Effect<boolean, SqlError.SqlError>,
  mustFind: (id: string) => Effect.Effect<UserRecord>
) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;

    const setPassword = (userId: string, passwordHash: string) =>
      Effect.gen(function* () {
        yield* sql`UPDATE app.users SET password_hash = ${passwordHash} WHERE id = ${userId}`;
        yield* sql`DELETE FROM app.sessions WHERE user_id = ${userId}`;
      }).pipe(sql.withTransaction, Effect.orDie);

    // The names go with the account (profiles cascade), and so do the views
    // of every name it held; a trigger forgets the resumes read from its
    // uploads (users_forget_imports): nothing about the account is kept.
    const deleteUsers = (ids: ReadonlyArray<string>) =>
      Effect.gen(function* () {
        if (ids.length === 0) return;
        yield* sql`DELETE FROM app.resume_views WHERE username IN (
          SELECT username FROM app.profiles WHERE user_id IN ${sql.in(ids)})`;
        yield* sql`DELETE FROM app.users WHERE id IN ${sql.in(ids)}`;
      });
    const deleteUser = (userId: string) =>
      deleteUsers([userId]).pipe(sql.withTransaction, Effect.orDie);

    // Unconfirmed accounts past their hold, deleted the same way.
    const purgeUnverified = (emptyBefore: Date, resumeBefore: Date) =>
      Effect.gen(function* () {
        const rows = yield* sql<{ id: string }>`SELECT u.id FROM app.users u
          WHERE u.email_verified_at IS NULL AND u.github_id IS NULL
            AND u.created_at < ${emptyBefore}
            AND (u.created_at < ${resumeBefore} OR NOT EXISTS (
              SELECT 1 FROM app.profiles p
              WHERE p.user_id = u.id AND p.kind = 'account'
                AND (p.stored_resume IS NOT NULL OR p.resume IS NOT NULL)))
          FOR UPDATE`;
        yield* deleteUsers(rows.map((r) => r.id));
        return rows.length;
      }).pipe(sql.withTransaction, Effect.orDie);

    const renameUser = (userId: string, username: string, retiredUntil: Date) =>
      Effect.gen(function* () {
        const [current] = yield* sql<{ username: string }>`
          SELECT username FROM app.profiles WHERE user_id = ${userId} AND kind = 'account'`;
        if (!current) return yield* Effect.die(`no account for ${userId}`);
        if (current.username === username) return yield* mustFind(userId);
        // Back to one of their own old names: its alias makes way.
        yield* sql`DELETE FROM app.profiles WHERE username = ${username}
          AND kind = 'alias' AND user_id = ${userId}`;
        if (yield* nameTaken(username))
          return yield* new UsernameUnavailable({ reason: 'taken' });
        yield* sql`DELETE FROM app.profiles WHERE username = ${username} AND kind = 'ghost'`;
        yield* sql`UPDATE app.profiles SET username = ${username}
          WHERE user_id = ${userId} AND kind = 'account'`;
        yield* sql`INSERT INTO app.profiles (username, kind, user_id, retired_until)
          VALUES (${current.username}, 'alias', ${userId}, ${retiredUntil})`;
        yield* sql`UPDATE app.resume_views SET username = ${username}
          WHERE username = ${current.username}`;
        return yield* mustFind(userId);
      }).pipe(sql.withTransaction, Effect.catchTag('SqlError', Effect.die));

    const resumeOf = (userId: string) =>
      sql<{
        stored: unknown;
        mirror: unknown;
        source: 'gist' | 'stored';
        gistId: string | null;
      }>`
        SELECT stored_resume AS stored, resume AS mirror, source, gist_id AS "gistId"
        FROM app.profiles WHERE user_id = ${userId} AND kind = 'account'`.pipe(
        Effect.map((rows) => rows[0]),
        Effect.orDie
      );

    const setGithubGrant = (
      userId: string,
      sealedToken: string,
      scopes: ReadonlyArray<string>
    ) =>
      sql`UPDATE app.users SET github_token = ${sealedToken}, github_scopes = ${scopes.join(
        ' '
      )}
        WHERE id = ${userId}`.pipe(Effect.asVoid, Effect.orDie);

    const githubGrant = (userId: string) =>
      sql<{ token: string | null; scopes: string | null }>`
        SELECT github_token AS token, github_scopes AS scopes FROM app.users WHERE id = ${userId}`.pipe(
        Effect.map(([row]) =>
          row?.token
            ? {
                sealedToken: row.token,
                scopes: (row.scopes ?? '').split(' ').filter(Boolean),
              }
            : undefined
        ),
        Effect.orDie
      );

    const saveMirrorFor = (
      userId: string,
      mirror: { githubId: number; gistId: string; resume: unknown }
    ) =>
      sql`UPDATE app.profiles SET github_id = ${mirror.githubId}, gist_id = ${
        mirror.gistId
      },
          resume = ${jsonbText(mirror.resume)}::jsonb, fetched_at = now()
        WHERE user_id = ${userId} AND kind = 'account'`.pipe(
        Effect.asVoid,
        Effect.orDie
      );

    // Sign-in sessions, email links and OAuth codes well past expiry: they
    // can no longer be used, so only their hashes and account ids were left.
    // (Expired OAuth tokens stay: they tell an app its refresh token was
    // replaced rather than unknown.)
    const purgeExpired = () =>
      Effect.gen(function* () {
        const gone = yield* Effect.all([
          sql`DELETE FROM app.sessions
            WHERE expires_at < now() - interval '30 days' RETURNING 1`,
          sql`DELETE FROM app.email_tokens
            WHERE expires_at < now() - interval '30 days' RETURNING 1`,
          sql`DELETE FROM app.oauth_codes
            WHERE expires_at < now() - interval '1 day' RETURNING 1`,
        ]);
        return gone.reduce((n, rows) => n + rows.length, 0);
      }).pipe(Effect.orDie);

    const purgeRetired = () =>
      sql<{ username: string }>`DELETE FROM app.profiles
        WHERE kind = 'alias' AND retired_until < now() RETURNING username`.pipe(
        Effect.map((rows) => rows.length),
        Effect.orDie
      );

    return {
      setPassword,
      deleteUser,
      purgeUnverified,
      renameUser,
      resumeOf,
      setGithubGrant,
      githubGrant,
      saveMirrorFor,
      purgeRetired,
      purgeExpired,
    };
  });
