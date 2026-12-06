import { Schema } from 'effect';

/** A skill's share of job posts naming it: first year, latest, and its peak. */
export const MentionShift = Schema.Struct({
  key: Schema.String,
  name: Schema.String,
  from: Schema.Number,
  to: Schema.Number,
  peak: Schema.Number,
  peakYear: Schema.String,
  /** Whether /jobs/trends/:skill has a page for it. */
  tracked: Schema.Boolean,
});
export type MentionShift = typeof MentionShift.Type;

/**
 * "Who is hiring?" since 2011, by the skills each post names (keyword
 * matched, so mentions rather than asks): the longest view of the market.
 */
export const MentionsSince = Schema.Struct({
  /** The first and latest years with enough posts (300+). */
  from: Schema.String,
  to: Schema.String,
  years: Schema.Array(
    Schema.Struct({ year: Schema.String, posts: Schema.Number })
  ),
  /** Named by the most more posts than in `from`. */
  rising: Schema.Array(MentionShift),
  /** Furthest below their peak now. */
  faded: Schema.Array(MentionShift),
  /** The biggest risers and faders, year by year: shares in `years` order. */
  lines: Schema.Array(
    Schema.Struct({
      key: Schema.String,
      name: Schema.String,
      shares: Schema.Array(Schema.Number),
    })
  ),
});
export type MentionsSince = typeof MentionsSince.Type;
