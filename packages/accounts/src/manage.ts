import {
  ConfirmationMismatch,
  InvalidLink,
  UsernameUnavailable,
} from '@repo/api';
import { ResumeVersions } from '@repo/resume-versions';
import { Duration, Effect } from 'effect';
import { accountsCore, normalEmail, normalName, unreachable } from './core';
import { hashPassword, hashToken, newToken } from './crypto';
import { passwordResetEmail } from './emails';
import { gistSync } from './gistSync';

const RESET_TTL = Duration.hours(1);
/** How long an old name keeps redirecting after a rename. */
export const RENAME_REDIRECT = Duration.days(90);

/** Changing an account: forgotten passwords, renames, deletion. */
export const accountManagement = Effect.gen(function* () {
  const { store, usernames, mailer, siteUrl, later, startSession } =
    yield* accountsCore;
  const gist = yield* gistSync;
  const versions = yield* ResumeVersions;

  /** Always succeeds, so it doesn't tell who has an account. */
  const requestPasswordReset = Effect.fn('Accounts.requestPasswordReset')(
    function* (email: string) {
      const found = yield* store.findByEmail(normalEmail(email));
      if (!found?.user.email) return;
      const token = newToken();
      yield* store.createEmailToken(
        found.user.id,
        found.user.email,
        hashToken(token),
        yield* later(RESET_TTL),
        'reset'
      );
      yield* mailer.send(
        passwordResetEmail(
          found.user.email,
          found.user.username,
          siteUrl,
          token
        )
      );
    }
  );

  /** A new password from an emailed link; signs in, and every other session ends. */
  const resetPassword = Effect.fn('Accounts.resetPassword')(function* (
    token: string,
    password: string
  ) {
    const userId = yield* store.consumeEmailToken(hashToken(token), 'reset');
    if (!userId) return yield* new InvalidLink();
    yield* store.setPassword(userId, yield* hashPassword(password));
    const user = yield* store.findById(userId);
    if (!user) return yield* new InvalidLink();
    return yield* startSession(user);
  });

  /** Their own linked GitHub login counts as theirs; their old aliases too (in the store). */
  const rename = Effect.fn('Accounts.rename')(function* (
    userId: string,
    name: string
  ) {
    const username = normalName(name);
    const user = yield* store.findById(userId);
    if (!user) return yield* Effect.die(`no user ${userId}`);
    const claimant =
      user.githubId !== null && user.githubLogin !== null
        ? { githubId: user.githubId, githubLogin: user.githubLogin }
        : undefined;
    const check = yield* usernames
      .check(username, claimant)
      .pipe(Effect.mapError(unreachable));
    if (!check.available && check.reason !== 'taken') {
      return yield* new UsernameUnavailable({ reason: check.reason });
    }
    return yield* store.renameUser(
      userId,
      username,
      yield* later(RENAME_REDIRECT)
    );
  });

  const deleteAccount = Effect.fn('Accounts.deleteAccount')(function* (
    userId: string,
    confirm: string
  ) {
    const user = yield* store.findById(userId);
    if (!user || normalName(confirm) !== user.username)
      return yield* new ConfirmationMismatch();
    yield* store.deleteUser(userId);
  });

  /** What the editor opens: the copy the page shows (the gist's when that is the source). */
  const currentResume = Effect.fn('Accounts.currentResume')(function* (
    userId: string
  ) {
    const found = yield* store.resumeOf(userId);
    if (!found) return yield* Effect.die(`no account for ${userId}`);
    // From the gist as it is now, so edits made on GitHub aren't overwritten.
    const fresh =
      found.source === 'gist' && found.gistId
        ? yield* gist.readGist(userId, found.gistId)
        : undefined;
    const primary =
      found.source === 'gist' ? fresh ?? found.mirror : found.stored;
    const here = yield* gist.startsHere({ ...found, userId });
    // No copy left (its gist went): the last version saved, not an empty
    // editor. Only its owner sees it; the page stays down until a save.
    const kept = primary ?? found.stored ?? found.mirror;
    const last =
      kept === null || kept === undefined
        ? (yield* versions.latest(userId))?.resume
        : undefined;
    return {
      resume: kept ?? last ?? null,
      // Where the next save goes, which the editor names on its button.
      source: here ? ('stored' as const) : found.source,
    };
  });

  /**
   * A session for the account a confirmation link just verified: the link
   * proves the inbox, as a reset link does, and is often opened on another
   * device (19 people in 30 days to 2026-12-17 landed signed out, none
   * signed in). Null when the account is gone.
   */
  const sessionAfterVerify = (userId: string) =>
    Effect.flatMap(store.findById(userId), (user) =>
      user
        ? Effect.map(startSession(user), (s) => s.token)
        : Effect.succeed(null)
    );

  return {
    requestPasswordReset,
    resetPassword,
    sessionAfterVerify,
    rename,
    deleteAccount,
    currentResume,
    purgeRetired: store.purgeRetired(),
    purgeExpired: store.purgeExpired(),
  };
});
