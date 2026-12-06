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

/** One month's "Who is hiring?" thread. */
export const MonthTrend = Schema.Struct({
  /** The thread's month, "2026-11". */
  month: Schema.String,
  /** Job posts in the thread (deleted ones included: they were posted). */
  posts: Schema.Number,
  /**
   * Posts made in the thread's first `asOfDay` days: how a month still in
   * progress compares with the ones before it at the same point.
   */
  early: Schema.Number,
  companies: Schema.Number,
  /** Companies posting for the first time since `firstMonth`; null early on. */
  newCompanies: Schema.NullOr(Schema.Number),
  remote: RemoteMix,
  /** Posts that state pay as numbers. */
  payStated: Schema.Number,
  /** Median of stated pay (annual USD, the middle of a range). */
  payMedian: Schema.NullOr(Schema.Number),
  /** Posts that offer visa sponsorship. */
  visa: Schema.Number,
  /** False for the newest thread, still taking posts. */
  complete: Schema.Boolean,
  /** Posts in the month's "Who wants to be hired?" thread, when imported. */
  seekers: Schema.NullOr(Schema.Number),
});
export type MonthTrend = typeof MonthTrend.Type;
