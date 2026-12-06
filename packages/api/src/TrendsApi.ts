import { Schema } from 'effect';
import { CountryReach } from './CountryReach';
import { CountryNotTracked, CountryTrend } from './CountryTrend';
import { Industries } from './Industries';
import { MentionsSince } from './MentionsSince';
import { SeekersSince } from './SeekersSince';
import { HttpApiEndpoint, HttpApiGroup } from 'effect/http-api';
import { Seniority } from './jobFacets';
import { IndustryTrend, IndustryNotTracked } from './IndustryTrend';
import { SkillNotTracked, SkillTrend } from './SkillTrend';
import {
  PayStats,
  RemoteMix,
  SkillShare,
  SkillSupply,
  TrendWindow,
} from './trendParts';

export { SkillShare, SkillSupply, TrendWindow } from './trendParts';
export { SkillNotTracked, SkillTrend } from './SkillTrend';

export { PayStats, RemoteMix } from './trendParts';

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

/** Stated pay at one level. */
export const PayBand = Schema.Struct({
  seniority: Seniority,
  ...PayStats.fields,
});
export type PayBand = typeof PayBand.Type;

/** The Hacker News hiring market, month by month. */
export const HiringTrends = Schema.Struct({
  updatedAt: Schema.String,
  firstMonth: Schema.String,
  /** Days the newest thread has been open. */
  asOfDay: Schema.Number,
  months: Schema.Array(MonthTrend),
  /** Months with no thread imported. */
  gaps: Schema.Array(Schema.String),
  /** The last three complete months, which the figures below describe. */
  window: TrendWindow,
  skills: Schema.Array(SkillShare),
  rising: Schema.Array(SkillShare),
  falling: Schema.Array(SkillShare),
  pay: Schema.Array(PayBand),
  /** Every thread's top-level posts since April 2011, counted, not read. */
  history: Schema.Array(
    Schema.Struct({
      month: Schema.String,
      jobs: Schema.NullOr(Schema.Number),
      seekers: Schema.NullOr(Schema.Number),
    })
  ),
  /** Skills by seekers per job post, most contested first. */
  supply: Schema.Array(SkillSupply),
  /** People seeking work since 2014, when their threads are imported. */
  seekersSince: Schema.NullOr(SeekersSince),
  industries: Schema.NullOr(Industries),
  /** People seeking work in each country against the posts open to them. */
  reach: Schema.Array(CountryReach),
  /** "Who is hiring?" since 2011 by the skills posts name, once imported. */
  mentionsSince: Schema.optional(Schema.NullOr(MentionsSince)),
  /** Countries (ISO codes) with a page at /jobs/trends/countries/:country. */
  countries: Schema.optional(Schema.Array(Schema.String)),
  /** Countries named by posts, as shares of posts that name one. */
  places: Schema.Array(
    Schema.Struct({
      code: Schema.String,
      posts: Schema.Number,
      share: Schema.Number,
    })
  ),
});
export type HiringTrends = typeof HiringTrends.Type;

/** Hiring trends from Hacker News "Who is hiring?". Open to everyone. */
export class TrendsApi extends HttpApiGroup.make('trends')
  .add(
    HttpApiEndpoint.get('overview', '/', { success: HiringTrends }),
    HttpApiEndpoint.get('skill', '/skills/:key', {
      params: { key: Schema.String },
      success: SkillTrend,
      error: SkillNotTracked,
    }),
    HttpApiEndpoint.get('industry', '/industries/:key', {
      params: { key: Schema.String },
      success: IndustryTrend,
      error: IndustryNotTracked,
    }),
    HttpApiEndpoint.get('country', '/countries/:country', {
      params: { country: Schema.String },
      success: CountryTrend,
      error: CountryNotTracked,
    })
  )
  .prefix('/trends') {}
