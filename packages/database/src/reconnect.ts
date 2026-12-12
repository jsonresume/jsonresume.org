import { Cause, Effect, Schedule } from 'effect';
import { SqlError } from 'effect/sql';

/** Postgres refused or dropped the connection: down, not a bad query. */
export const isConnectionLost = (u: unknown): boolean =>
  SqlError.isSqlError(u) && u.reason._tag === 'ConnectionError';

const lost = (cause: Cause.Cause<unknown>) =>
  cause.reasons.some((reason) =>
    isConnectionLost(
      Cause.isFailReason(reason)
        ? reason.error
        : Cause.isDieReason(reason)
        ? reason.defect
        : undefined
    )
  );

/**
 * Runs a read again while Postgres is unreachable, as when an unattended
 * security update restarts it (back in about 2 seconds): 13 resume pages
 * failed with ECONNREFUSED in 3 seconds on 2026-12-08. Failed or died
 * (stores turn SqlError into a defect), the read is tried again; anything
 * else passes through. Reads only: a write may have landed before the
 * connection went.
 */
export const retryLostConnection = <A, E, R>(
  self: Effect.Effect<A, E, R>
): Effect.Effect<A, E, R> =>
  self.pipe(
    Effect.sandbox,
    // 0.25s, 0.5s, 1s, 2s, 4s: about 8 seconds in all.
    Effect.retry({
      while: lost,
      schedule: Schedule.exponential('250 millis'),
      times: 5,
    }),
    Effect.catch(Effect.failCause)
  );
