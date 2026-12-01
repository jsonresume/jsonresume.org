import {
  EmailTaken,
  GithubUnreachable,
  NoResume,
  Unauthorized,
  UsernameUnavailable,
} from '@repo/api';
import type { Actor } from '@repo/resume-versions';
import { Usernames } from '@repo/profiles';
import { SqlClient } from 'effect/sql';
import { privacyQueries } from './privacy';
import {
  Clock,
  Config,
  Context,
  Duration,
  Effect,
  Layer,
  Predicate,
} from 'effect';
import {
  decoyHash,
  hashPassword,
  hashToken,
  newToken,
  verifyPassword,
} from './crypto';
import {
  accountsCore,
  normalEmail,
  normalName,
  refuseSignIn,
  unreachable,
  unverifiedHold,
  type SignedIn,
} from './core';
import { gistSync } from './gistSync';
import { joinEmailAccount } from './githubMatch';
import { lifecycleEmails } from './lifecycle';
import { accountManagement } from './manage';
import { resumeSaving } from './resumes';
import type { GithubIdentity, UserRecord } from './store';

export { SESSION_TTL, UNVERIFIED_TTL, type SignedIn } from './core';

/** Signing up and in, sessions, verification and GitHub (docs/ACCOUNTS_AND_USERNAMES.md). */
export class Accounts extends Context.Service<
  Accounts,
  Effect.Success<typeof make>
>()('@repo/accounts/Accounts') {
  static readonly layer = Layer.effect(
    Accounts,
    Effect.suspend(() => make)
  );
}

const make = Effect.gen(function* () {
  const {
    store,
    usernames,
    mailer,
    startSession,
    sendVerification,
    claimable,
  } = yield* accountsCore;
  const management = yield* accountManagement;
  const gist = yield* gistSync;
  const lifecycle = yield* lifecycleEmails;
  const privacy = privacyQueries(yield* SqlClient.SqlClient);
  const { saveResume, restoreVersion, setSource } = yield* resumeSaving(gist);
  /** The page's theme (meta.theme), saved as a version like any change. */
  const setTheme = Effect.fn('Accounts.setTheme')(function* (
    userId: string,
    slug: string,
    actor: Actor
  ) {
    const { resume } = yield* management.currentResume(userId);
    if (!Predicate.isObject(resume) || Array.isArray(resume))
      return yield* new NoResume();
    const meta = Predicate.isObject(resume['meta']) ? resume['meta'] : {};
    const themed = { ...resume, meta: { ...meta, theme: slug } };
    return yield* saveResume(userId, themed, actor);
  });
  const signUp = Effect.fn('Accounts.signUp')(function* (input: {
    email: string;
    password: string;
    username: string;
  }) {
    const email = normalEmail(input.email);
    const username = normalName(input.username);
    yield* claimable(username);
    if (yield* store.findByEmail(email)) return yield* new EmailTaken();
    const user = yield* store.createEmailUser({
      email,
      username,
      passwordHash: yield* hashPassword(input.password),
    });
    yield* sendVerification(user);
    return yield* startSession(user);
  });

  const signIn = Effect.fn('Accounts.signIn')(function* (input: {
    email: string;
    password: string;
  }) {
    const found = yield* store.findByEmail(normalEmail(input.email));
    const hash = found?.passwordHash ?? (yield* decoyHash);
    const ok = yield* verifyPassword(input.password, hash);
    if (!found || found.passwordHash === null || !ok)
      return yield* refuseSignIn(found);
    return yield* startSession(found.user);
  });

  const session = Effect.fn('Accounts.session')(function* (token: string) {
    const user = yield* store.findSession(hashToken(token));
    if (!user) return yield* new Unauthorized();
    return user;
  });

  /** Existing GitHub users sign in; new ones get their login, or must pick a name. */
  const githubSignIn = Effect.fn('Accounts.githubSignIn')(function* (
    identity: GithubIdentity
  ) {
    const existing = yield* store.findByGithubId(identity.id);
    // Or the email account GitHub's verified email belongs to (githubMatch).
    const known = existing ?? (yield* joinEmailAccount(store, identity));
    if (known) {
      yield* gist.keepGrant(known.id, identity);
      const session = yield* startSession(known);
      const linked = existing === undefined;
      return { _tag: 'SignedIn', created: false, linked, ...session } as const;
    }
    const claimant = { githubId: identity.id, githubLogin: identity.login };
    const login = normalName(identity.login);
    const check = yield* usernames
      .check(login, claimant)
      .pipe(Effect.mapError(unreachable));
    if (!check.available) return { _tag: 'ChooseUsername' } as const;
    const user = yield* store.createGithubUser(identity, login);
    yield* gist.keepGrant(user.id, identity);
    const session = yield* startSession(user);
    return { _tag: 'SignedIn', created: true, ...session } as const;
  });

  const completeGithub = Effect.fn('Accounts.completeGithub')(function* (
    identity: GithubIdentity,
    name: string
  ) {
    const username = normalName(name);
    yield* claimable(username, {
      githubId: identity.id,
      githubLogin: identity.login,
    });
    const existing = yield* store.findByGithubId(identity.id);
    const user =
      existing ?? (yield* store.createGithubUser(identity, username));
    yield* gist.keepGrant(user.id, identity);
    return yield* startSession(user);
  });

  return {
    ...management,
    signUp,
    signIn,
    session,
    signOut: (token: string) => store.deleteSession(hashToken(token)),
    resendVerification: (user: UserRecord) => sendVerification(user),
    verifyEmail: (token: string) =>
      store.consumeEmailToken(hashToken(token), 'verify'),
    checkUsername: (name: string) =>
      usernames.check(normalName(name)).pipe(Effect.mapError(unreachable)),
    githubSignIn,
    completeGithub,
    linkGithub: (userId: string, identity: GithubIdentity) =>
      store
        .linkGithub(userId, identity)
        .pipe(Effect.tap(() => gist.keepGrant(userId, identity))),
    /** Whether saves can go to their gist (GitHub granted the gist scope). */
    canWriteGist: gist.canWrite,
    account: (userId: string) => store.account(userId),
    saveResume,
    ...privacy,
    ...lifecycle,
    setTheme,
    restoreVersion,
    setSource,
    emailDelivery: mailer.enabled,
    /** Free the names of email accounts never verified within their hold. */
    purgeUnverified: Effect.gen(function* () {
      const now = yield* Clock.currentTimeMillis;
      const before = (hasResume: boolean) =>
        new Date(now - Duration.toMillis(unverifiedHold(hasResume)));
      return yield* store.purgeUnverified(before(false), before(true));
    }),
  };
});
