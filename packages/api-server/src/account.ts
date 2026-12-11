import { Accounts, type AccountRecord } from '@repo/accounts';
import { THEME_METADATA } from '@jsonresume/theme-metadata';
import { Account, CurrentUser, JsonResumeApi, UnknownTheme } from '@repo/api';
import { Context, Effect } from 'effect';
import { emailSettings, setEmailSettings } from '@repo/job-digest';
import { PreferenceStore } from '@repo/jobs';
import { HttpApiBuilder } from 'effect/http-api';
import { clearSession } from './http';
import { pageHasResume } from './pageResume';
import { Profiles } from '@repo/profiles';
import { track } from '@repo/posthog';
import { savedProperties, userActor } from '@repo/resume-versions';

const toAccount = (
  record: AccountRecord,
  emailDelivery: boolean,
  gistWrite: boolean,
  pagePrivate: boolean,
  hasResume: boolean
) => {
  const { user } = record;
  const verified = user.emailVerified || user.githubId !== null;
  return new Account({
    username: user.username,
    path: `/@${user.username}`,
    public: verified && hasResume,
    pagePrivate,
    email: user.email,
    emailVerified: user.emailVerified,
    github: user.githubLogin
      ? { login: user.githubLogin, avatarUrl: user.avatarUrl }
      : null,
    source: record.source,
    hasStoredResume: record.hasStoredResume,
    emailDelivery,
    gistWrite,
  });
};

/** The signed-in user's account: where the resume comes from. */
export const AccountHandlers = HttpApiBuilder.group(
  JsonResumeApi,
  'account',
  (handlers) =>
    Effect.gen(function* () {
      const accounts = yield* Accounts;
      const profiles = yield* Profiles;
      const services = Context.make(Accounts, accounts).pipe(
        Context.add(PreferenceStore, yield* PreferenceStore)
      );
      const current = Effect.gen(function* () {
        const user = yield* CurrentUser;
        const record = yield* accounts.account(user.id);
        if (!record) return yield* Effect.die(`no account for ${user.id}`);
        return toAccount(
          record,
          accounts.emailDelivery,
          yield* accounts.canWriteGist(user.id),
          yield* accounts.pagePrivate(user.id),
          yield* pageHasResume(profiles, record)
        );
      });
      return handlers.handleAll({
        get: () => current,
        saveResume: ({ payload }) =>
          Effect.gen(function* () {
            const user = yield* CurrentUser;
            const saved = yield* accounts.saveResume(
              user.id,
              payload.resume,
              userActor
            );
            yield* track(user.id, 'resume_saved', {
              via: 'dashboard',
              ...savedProperties(saved, 'editor'),
            });
            return yield* current;
          }),
        privacy: () =>
          Effect.flatMap(CurrentUser, (user) => accounts.privacy(user.id)),
        setPrivacy: ({ payload }) =>
          Effect.gen(function* () {
            const user = yield* CurrentUser;
            const before = yield* accounts.pagePrivate(user.id);
            const after = yield* accounts.changePrivacy(user.id, payload);
            if (after.pagePrivate !== before)
              yield* track(user.id, 'page_privacy_changed', {
                private: after.pagePrivate,
                via: 'dashboard',
              });
            return after;
          }),
        emails: () =>
          Effect.gen(function* () {
            const user = yield* CurrentUser;
            return yield* emailSettings(user.id).pipe(Effect.provide(services));
          }),
        setEmails: ({ payload }) =>
          Effect.gen(function* () {
            const user = yield* CurrentUser;
            return yield* setEmailSettings(user.id, payload).pipe(
              Effect.provide(services)
            );
          }),
        setTheme: ({ payload }) =>
          Effect.gen(function* () {
            if (!Object.hasOwn(THEME_METADATA, payload.theme))
              return yield* new UnknownTheme();
            const user = yield* CurrentUser;
            const saved = yield* accounts.setTheme(
              user.id,
              payload.theme,
              userActor
            );
            yield* track(user.id, 'resume_saved', {
              via: 'dashboard',
              ...savedProperties(saved, 'editor'),
            });
            yield* track(user.id, 'theme_chosen', {
              theme: payload.theme,
              from: 'gallery',
            });
            return yield* current;
          }),
        rename: ({ payload }) =>
          Effect.gen(function* () {
            const user = yield* CurrentUser;
            yield* accounts.rename(user.id, payload.username);
            yield* track(user.id, 'username_changed');
            return yield* current;
          }),
        delete: ({ payload }) =>
          Effect.gen(function* () {
            const user = yield* CurrentUser;
            // What was left, for whether deleting did what was wanted: a
            // gist's page stays up after it (13 of 19 deletions in 30 days
            // to 2026-12-08 came minutes after a GitHub sign-up).
            const record = yield* accounts.account(user.id);
            yield* accounts.deleteAccount(user.id, payload.confirm);
            yield* clearSession;
            yield* track(user.id, 'account_deleted', {
              reason: payload.reason ?? null,
              source: record?.source ?? null,
              github: record ? record.user.githubId !== null : null,
              had_resume: record
                ? record.hasStoredResume || record.hasMirror
                : null,
            });
          }),
        setSource: ({ payload }) =>
          Effect.gen(function* () {
            const user = yield* CurrentUser;
            yield* accounts.setSource(user.id, payload.source);
            yield* track(user.id, 'resume_source_changed', {
              source: payload.source,
            });
            return yield* current;
          }),
      });
    })
);
