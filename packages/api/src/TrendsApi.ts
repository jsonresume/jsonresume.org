import { Schema } from 'effect';
import { CountryReach } from './CountryReach';
import { CountryNotTracked, CountryTrend } from './CountryTrend';
import { Industries } from './Industries';
import { SeekersSince } from './SeekersSince';
import { HttpApiEndpoint, HttpApiGroup } from 'effect/http-api';
import { Seniority } from './jobFacets';
import { IndustryTrend, IndustryNotTracked } from './IndustryTrend';
import { PayStats, RemoteMix } from './trendParts';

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

/** Stated pay at one level. */
export const PayBand = Schema.Struct({
  seniority: Seniority,
  ...PayStats.fields,
});
export type PayBand = typeof PayBand.Type;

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
});
export type SkillTrend = typeof SkillTrend.Type;

export class SkillNotTracked extends Schema.TaggedError<SkillNotTracked>()(
  'SkillNotTracked',
  { key: Schema.String },
  { httpApiStatus: 404 }
) {}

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
