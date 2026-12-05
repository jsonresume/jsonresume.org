import { Schema } from 'effect';

/**
 * People seeking work in one country against the job posts open to them,
 * over the trends' window: posts based there, remote posts open to its
 * region, and remote posts open anywhere. Each post counts once.
 */
export const CountryReach = Schema.Struct({
  /** ISO 3166 code, "IN". */
  code: Schema.String,
  /** "Who wants to be hired?" posts from people there. */
  seekers: Schema.Number,
  /** Job posts based there (on-site, hybrid or remote). */
  local: Schema.Number,
  /** Remote posts based elsewhere but open to its region. */
  remote: Schema.Number,
  /** Remote posts open anywhere. */
  anywhere: Schema.Number,
  /** All of the above. */
  open: Schema.Number,
});
export type CountryReach = typeof CountryReach.Type;
