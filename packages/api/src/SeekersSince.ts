import { Schema } from 'effect';

/** A skill's share of seekers in the first year against the latest. */
export const SeekerShift = Schema.Struct({
  key: Schema.String,
  name: Schema.String,
  from: Schema.Number,
  to: Schema.Number,
  /** Whether /jobs/trends/:skill has a page for it. */
  tracked: Schema.Boolean,
});
export type SeekerShift = typeof SeekerShift.Type;

/**
 * "Who wants to be hired?" since 2014, read from each post's template
 * lines: the long view the job posts can't give.
 */
export const SeekersSince = Schema.Struct({
  /** The first and latest years with enough posts (300+). */
  from: Schema.String,
  to: Schema.String,
  years: Schema.Array(
    Schema.Struct({
      year: Schema.String,
      seekers: Schema.Number,
      /** Of posts answering "Remote:", those who won't work remotely. */
      onsiteOnly: Schema.Number,
      /** Of posts answering "Willing to relocate:", those who will. */
      relocate: Schema.Number,
      /** Of posts naming a country, those outside the US. */
      outsideUs: Schema.Number,
    })
  ),
  /** Skills listed by the most more (or fewer) seekers than in `from`. */
  rising: Schema.Array(SeekerShift),
  falling: Schema.Array(SeekerShift),
});
export type SeekersSince = typeof SeekersSince.Type;
