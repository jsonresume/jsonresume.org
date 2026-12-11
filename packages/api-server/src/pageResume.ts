import type { AccountRecord } from '@repo/accounts';
import { Profiles, Username } from '@repo/profiles';
import { Effect, Schema } from 'effect';

const isUsername = Schema.is(Username);

/**
 * Whether /@username has a resume to show. A stored page has one once
 * saved. A gist page has one once its gist was found, which is kept (the
 * mirror); a GitHub account without that copy yet is looked up once, which
 * keeps it when found. GitHub sign-ups without a gist were told their page
 * was live, and the themes gallery sent them to a 404 to preview themes on
 * it (2026-12-11). When GitHub can't be reached, it is taken as there.
 */
export const pageHasResume = (
  profiles: Profiles['Service'],
  record: AccountRecord
) =>
  Effect.gen(function* () {
    if (record.source === 'stored') return record.hasStoredResume;
    const { username, githubLogin } = record.user;
    if (githubLogin === null) return false;
    if (record.hasMirror || !isUsername(username)) return true;
    return yield* profiles.resume(username, { owner: true }).pipe(
      Effect.as(true),
      Effect.catchTag('ProfileNotFound', () => Effect.succeed(false)),
      Effect.orElseSucceed(() => true)
    );
  });
