import { Schema } from 'effect';
import { MonthTrend } from './trendParts';

/** A skill in one month's posts, against the month before. */
const MonthSkill = Schema.Struct({
  key: Schema.String,
  name: Schema.String,
  /** Posts asking for it this month, and their share of the month's posts. */
  posts: Schema.Number,
  share: Schema.Number,
  /** Its share the month before, when that month was read. */
  before: Schema.NullOr(Schema.Number),
  /** Whether /jobs/trends/:skill has a page for it. */
  tracked: Schema.Boolean,
});

/**
 * One month's "Who is hiring?" thread on its own: its figures against the
 * month before, the skills its posts asked for, and every company that
 * posted in it.
 */
export const HiringMonth = Schema.Struct({
  /** "2026-12". */
  month: Schema.String,
  /**
   * Its figures; `seekers` here (and in `previous`) is everyone who posted
   * in "Who wants to be hired?", as the thread counts them, not only the
   * posts that could be read.
   */
  figures: MonthTrend,
  /** The month before, when it was read too. */
  previous: Schema.NullOr(MonthTrend),
  /** The months either side with a page, for moving between them. */
  older: Schema.NullOr(Schema.String),
  newer: Schema.NullOr(Schema.String),
  /** For a month still taking posts: how many days its thread has been open. */
  day: Schema.NullOr(Schema.Number),
  /**
   * For a month still taking posts: the six complete months before it,
   * posts made by the same day on average (the overview's "so far").
   */
  pace: Schema.NullOr(Schema.Number),
  /**
   * For a month still taking posts: "Who wants to be hired?" posts read by
   * the same day, this month (`now`) and on average over the six complete
   * months before (`usual`).
   */
  seekersPace: Schema.NullOr(
    Schema.Struct({ now: Schema.Number, usual: Schema.Number })
  ),
  /** The Hacker News threads for the month, when imported. */
  hiringThread: Schema.NullOr(Schema.String),
  seekersThread: Schema.NullOr(Schema.String),
  /** Most asked for first. */
  skills: Schema.Array(MonthSkill),
  /**
   * Every company that posted, most posts first. `slug` is its page at
   * /jobs/companies/:slug, null when all its posts were deleted since.
   */
  companies: Schema.Array(
    Schema.Struct({
      name: Schema.String,
      posts: Schema.Number,
      slug: Schema.NullOr(Schema.String),
    })
  ),
});
export type HiringMonth = typeof HiringMonth.Type;

/** No thread read for that month (or not a month, "2026-12"). */
export class MonthNotTracked extends Schema.TaggedError<MonthNotTracked>()(
  'MonthNotTracked',
  { month: Schema.String },
  { httpApiStatus: 404 }
) {}
