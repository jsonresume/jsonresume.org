import { Schema } from 'effect';
import { Seniority } from './jobFacets';
import {
  PayStats,
  RemoteMix,
  SkillShare,
  SkillSupply,
  TrendWindow,
} from './trendParts';

/** One skill across the threads. */
export const SkillTrend = Schema.Struct({
  key: Schema.String,
  name: Schema.String,
  months: Schema.Array(
    Schema.Struct({
      month: Schema.String,
      posts: Schema.Number,
      share: Schema.Number,
      /** Share of the month's seekers listing it, when imported. */
      seekers: Schema.NullOr(Schema.Number),
      /** False for the newest thread, still taking posts. */
      complete: Schema.Boolean,
    })
  ),
  window: TrendWindow,
  /** Seekers listing it in the window, and per job post asking. */
  supply: Schema.NullOr(SkillSupply),
  /** Posts asking for the skill in the window, and their share. */
  current: SkillShare,
  /** Stated pay for the skill in the last 12 months, and for every post. */
  pay: Schema.NullOr(PayStats),
  allPay: Schema.NullOr(PayStats),
  remote: RemoteMix,
  seniority: Schema.Array(
    Schema.Struct({ seniority: Seniority, posts: Schema.Number })
  ),
  /** Skills asked for alongside it: their share of this skill's posts. */
  together: Schema.Array(SkillShare),
  /** Companies asking for it in the window. */
  companies: Schema.Array(
    Schema.Struct({ name: Schema.String, posts: Schema.Number })
  ),
  /** Public resumes on jsonresume.org that list it. */
  resumes: Schema.Number,
  /**
   * The share of each year's "Who wants to be hired?" posts listing it,
   * since 2014, oldest first (years with 300+ posts).
   */
  seekerYears: Schema.Array(
    Schema.Struct({
      year: Schema.String,
      seekers: Schema.Number,
      share: Schema.Number,
    })
  ),
  /**
   * The share of each year's "Who is hiring?" posts naming it, since
   * 2011, oldest first (years with 300+ posts): read by keyword, so
   * mentions rather than asks. Empty for skills the keywords don't cover.
   */
  mentionYears: Schema.optional(
    Schema.Array(
      Schema.Struct({
        year: Schema.String,
        posts: Schema.Number,
        share: Schema.Number,
      })
    )
  ),
});
export type SkillTrend = typeof SkillTrend.Type;

export class SkillNotTracked extends Schema.TaggedError<SkillNotTracked>()(
  'SkillNotTracked',
  { key: Schema.String },
  { httpApiStatus: 404 }
) {}
