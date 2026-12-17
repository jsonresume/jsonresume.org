import { Accounts, GithubOAuth, newToken } from '@repo/accounts';
import { sessionCookie } from '@repo/api';
import { Config, Duration, Effect, Option } from 'effect';
import { HttpRouter, HttpServerResponse } from 'effect/http';
import { OAUTH_COOKIE, PENDING_COOKIE, withSession } from './http';
import { OAUTH_SECONDS, PENDING_SECONDS, sealedCookies } from './pending';
import { tracker } from '@repo/posthog';

const base = {
  path: '/',
  secure: true,
  sameSite: 'lax',
  httpOnly: true,
} as const;

/** Only paths on this site, so a link can't send people elsewhere after sign-in. */
const safeNext = (next: string | null) =>
  next &&
  next.startsWith('/') &&
  !next.startsWith('//') &&
  !next.startsWith('/\\')
    ? next
    : '/dashboard';

/**
 * Where a new account lands unless ?next= says: the editor, where a resume
 * is made (import, form or example). Sign-ups landing on the overview
 * mostly never made one (11 of 46 GitHub ones, week to 2026-11-30).
 */
export const NEW_ACCOUNT_HOME = '/dashboard/editor?welcome=1';

const go = (location: string) =>
  HttpServerResponse.redirect(location, { status: 302 });

/**
 * Sign in with GitHub, outside the HttpApi because it is all redirects:
 * /api/auth/github starts it (intent signin or link), GitHub returns to
 * /api/auth/callback/github, and /api/auth/verify confirms an email link.
 */
export const GithubRoutes = HttpRouter.use((router) =>
  Effect.gen(function* () {
    // Resolved once here, so the routes need nothing per request.
    const oauth = yield* GithubOAuth;
    const accounts = yield* Accounts;
    const track = yield* tracker;
    const { sealOAuth, openOAuth, sealPending } = yield* sealedCookies;
    const site = yield* Config.String('SITE_URL');

    yield* router.add('GET', '/api/auth/github', (request) =>
      Effect.gen(function* () {
        const url = new URL(request.url, site);
        const intent =
          url.searchParams.get('intent') === 'link' ? 'link' : 'signin';
        const state = newToken();
        const sealed = yield* sealOAuth({
          state,
          intent,
          next: safeNext(url.searchParams.get('next')),
        });
        return yield* HttpServerResponse.setCookie(
          go(oauth.authorizeUrl(state, `${site}/api/auth/callback/github`)),
          OAUTH_COOKIE,
          sealed,
          { ...base, maxAge: Duration.seconds(OAUTH_SECONDS) }
        ).pipe(Effect.orDie);
      }).pipe(Effect.orDie)
    );

    yield* router.add('GET', '/api/auth/callback/github', (request) =>
      Effect.gen(function* () {
        const url = new URL(request.url, site);
        // Cancelled on GitHub's page: not an expired sign-in.
        if (url.searchParams.get('error') === 'access_denied')
          return go('/signin?error=github-cancelled');
        const started = yield* openOAuth(request.cookies[OAUTH_COOKIE]);
        const code = url.searchParams.get('code');
        if (
          Option.isNone(started) ||
          !code ||
          url.searchParams.get('state') !== started.value.state
        ) {
          return go('/signin?error=github-expired');
        }
        const { intent, next } = started.value;
        const identity = yield* oauth.identify(
          code,
          `${site}/api/auth/callback/github`
        );

        if (intent === 'link') {
          const token = request.cookies[sessionCookie.key];
          const user = token
            ? yield* Effect.option(accounts.session(token))
            : Option.none();
          if (Option.isNone(user))
            return go('/signin?next=/dashboard/settings');
          return yield* accounts.linkGithub(user.value.id, identity).pipe(
            Effect.as(go('/dashboard/settings?github=linked')),
            Effect.catchTag('GithubTaken', () =>
              Effect.succeed(go('/dashboard/settings?github=taken'))
            )
          );
        }

        const result = yield* accounts.githubSignIn(identity);
        if (result._tag === 'SignedIn') {
          // A new account whose GitHub login was free is a sign-up.
          yield* track(
            result.user.id,
            result.created ? 'user_signed_up' : 'user_signed_in',
            // linked: an email account found by its email, GitHub now joined.
            'linked' in result && result.linked
              ? { method: 'github', linked: true }
              : { method: 'github' }
          );
          return yield* withSession(
            go(
              result.created && next === '/dashboard' ? NEW_ACCOUNT_HOME : next
            ),
            result.token
          );
        }
        const pending = yield* sealPending(identity);
        return yield* HttpServerResponse.setCookie(
          go(
            next === '/dashboard'
              ? '/signup/username'
              : `/signup/username?next=${encodeURIComponent(next)}`
          ),
          PENDING_COOKIE,
          pending,
          {
            ...base,
            maxAge: Duration.seconds(PENDING_SECONDS),
          }
        ).pipe(Effect.orDie);
      }).pipe(
        Effect.catchTags({
          GithubOAuthFailed: (e) =>
            Effect.as(
              Effect.logWarning('GitHub sign-in failed', {
                message: e.message,
              }),
              go('/signin?error=github')
            ),
          GithubUnreachable: () =>
            Effect.succeed(go('/signin?error=github-down')),
        }),
        Effect.orDie
      )
    );

    yield* router.add('GET', '/api/auth/verify', (request) =>
      Effect.gen(function* () {
        const url = new URL(request.url, 'http://local');
        const token = url.searchParams.get('token');
        const verified = token ? yield* accounts.verifyEmail(token) : undefined;
        if (!verified) return go('/dashboard?verified=expired');
        // No resume yet: to the editor, where one is made. The overview's
        // checklist got 5 clicks in 67 showings, and 7 of 30 such accounts
        // ever made a resume (4 weeks to 2026-12-09).
        const account = yield* accounts.account(verified);
        const empty =
          account !== undefined &&
          account.source === 'stored' &&
          !account.hasStoredResume;
        const to = go(
          empty ? '/dashboard/editor?verified=1' : '/dashboard?verified=1'
        );
        // Opened where nobody is signed in (often a phone): sign them in. A
        // different account signed in here keeps its session.
        const current = request.cookies[sessionCookie.key];
        const signedIn = current
          ? Option.isSome(yield* Effect.option(accounts.session(current)))
          : false;
        const fresh = signedIn
          ? null
          : yield* accounts.sessionAfterVerify(verified);
        yield* track(verified, 'email_verified', {
          to_editor: empty,
          signed_in_by_link: fresh !== null,
        });
        return fresh ? yield* withSession(to, fresh) : to;
      })
    );
  })
);
