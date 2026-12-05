import { Schema } from 'effect';

/** Posts by where the work is: the post's own words, read by the parser. */
export const RemoteMix = Schema.Struct({
  onsite: Schema.Number,
  hybrid: Schema.Number,
  /** Remote within named countries or regions ("Remote (US)"). */
  region: Schema.Number,
  /** Remote from anywhere. */
  anywhere: Schema.Number,
  unspecified: Schema.Number,
});
export type RemoteMix = typeof RemoteMix.Type;

/** Stated pay, annual USD: the middle of each post's range. */
export const PayStats = Schema.Struct({
  median: Schema.Number,
  p25: Schema.Number,
  p75: Schema.Number,
  /** Posts behind the numbers. */
  n: Schema.Number,
});
export type PayStats = typeof PayStats.Type;
