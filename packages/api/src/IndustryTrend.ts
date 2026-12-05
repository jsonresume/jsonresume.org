import { Schema } from 'effect';
import { Seniority } from './jobFacets';
import { CompanyStage, Sector } from './jobVocabulary';
import { PayStats, RemoteMix } from './trendParts';

/**
 * One industry across the "Who is hiring?" threads whose posts have been
 * read for what the company works on (from October 2026).
 */
export const IndustryTrend = Schema.Struct({
  key: Sector,
  name: Schema.String,
  /** Months read for it, oldest first. */
  months: Schema.Array(
    Schema.Struct({
      month: Schema.String,
      posts: Schema.Number,
      /** Of the month's posts that say what the company works on. */
      share: Schema.Number,
      /** False for the newest thread, still taking posts. */
      complete: Schema.Boolean,
    })
  ),
  /** The complete months the figures below describe. */
  from: Schema.String,
  to: Schema.String,
  posts: Schema.Number,
  /** Of the posts in those months that say what the company works on. */
  share: Schema.Number,
  remote: RemoteMix,
  /** Stated pay in it, and across every post read, in those months. */
  pay: Schema.NullOr(PayStats),
  allPay: Schema.NullOr(PayStats),
  seniority: Schema.Array(
    Schema.Struct({ seniority: Seniority, posts: Schema.Number })
  ),
  /** How far along its companies are, as their posts say. */
  stages: Schema.Array(
    Schema.Struct({ stage: CompanyStage, posts: Schema.Number })
  ),
  /** Skills its posts ask for most, against every post read. */
  skills: Schema.Array(
    Schema.Struct({
      key: Schema.String,
      name: Schema.String,
      posts: Schema.Number,
      share: Schema.Number,
      /** Its share of every post that says what the company works on. */
      overall: Schema.Number,
      /** Whether /jobs/trends/:skill has a page for it. */
      tracked: Schema.Boolean,
    })
  ),
  /** Companies in it hiring in those months. */
  companies: Schema.Array(
    Schema.Struct({ name: Schema.String, posts: Schema.Number })
  ),
});
export type IndustryTrend = typeof IndustryTrend.Type;

export class IndustryNotTracked extends Schema.TaggedError<IndustryNotTracked>()(
  'IndustryNotTracked',
  { key: Schema.String },
  { httpApiStatus: 404 }
) {}
