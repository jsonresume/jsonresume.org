import type { OAuthError } from '@repo/api';
import { Effect } from 'effect';

/**
 * Where a redirect URI goes, without its path or query: "http://192.168.1.5",
 * "cursor:". Enough to name the app a refused registration came from.
 */
export const redirectOrigins = (uris: ReadonlyArray<string>) =>
  uris
    .map((uri) => {
      const parsed = URL.parse(uri);
      if (!parsed) return 'unparsable';
      return parsed.host
        ? `${parsed.protocol}//${parsed.host}`
        : parsed.protocol;
    })
    .join(' ');

/**
 * Logs why an OAuth request was refused (the error, the public client id or
 * name, and for a registration where its redirects go; never a token or
 * code), so a client stuck on invalid_grant can be told apart from a bad
 * request, and named.
 */
export const logRefusal =
  (endpoint: string, fields: Record<string, string | undefined> = {}) =>
  <A, R>(self: Effect.Effect<A, OAuthError, R>) =>
    Effect.tapError(self, (e) =>
      Effect.logInfo('oauth refused', {
        endpoint,
        ...fields,
        error: e.error,
        description: e.error_description,
      })
    );
