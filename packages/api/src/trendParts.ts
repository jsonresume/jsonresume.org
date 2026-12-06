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

/** A skill's share of posts now, and a year before. */
export const SkillShare = Schema.Struct({
  key: Schema.String,
  name: Schema.String,
  posts: Schema.Number,
  /** Share of posts in the window, 0 to 1. */
  share: Schema.Number,
  /** Share in the same months a year earlier, when there is data. */
  before: Schema.NullOr(Schema.Number),
});
export type SkillShare = typeof SkillShare.Type;

/** The months a figure covers, and the posts in them. */
export const TrendWindow = Schema.Struct({
  from: Schema.String,
  to: Schema.String,
  posts: Schema.Number,
});

/** A skill's supply and demand: people offering it per job post asking. */
export const SkillSupply = Schema.Struct({
  key: Schema.String,
  name: Schema.String,
  /** Job posts asking for it in the window. */
  jobs: Schema.Number,
  /** "Who wants to be hired?" posts listing it in the same months. */
  seekers: Schema.Number,
  /** Seekers per job post: above 1, more people offer it than posts ask. */
  perJob: Schema.Number,
});
export type SkillSupply = typeof SkillSupply.Type;
