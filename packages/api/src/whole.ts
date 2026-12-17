import { Schema } from 'effect';

/**
 * A whole number written in a URL (an id, a version, a page size). Plain
 * NumberFromString let `1e30` or `NaN` through to Postgres, which answered
 * "bigint out of range" and the request a 500 (a scanner, 21 times on
 * 2026-12-17); out of range, it is now a 400.
 */
export const WholeFromString = Schema.NumberFromString.pipe(
  Schema.check(
    Schema.isInt(),
    Schema.isBetween({ minimum: 0, maximum: Number.MAX_SAFE_INTEGER })
  )
);

/** A resume version number: a Postgres integer, so at most 2^31 - 1. */
export const VersionFromString = Schema.NumberFromString.pipe(
  Schema.check(
    Schema.isInt(),
    Schema.isBetween({ minimum: 0, maximum: 2_147_483_647 })
  )
);
