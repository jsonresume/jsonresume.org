import { Schema } from 'effect';
import { HttpApiEndpoint, HttpApiGroup } from 'effect/http-api';
import { Authentication } from './Authentication';
import { NoResume } from './errors';
import { TrendWindow } from './TrendsApi';

/** One skill on the user's resume, in the "Who is hiring?" market. */
export const SkillMarket = Schema.Struct({
  key: Schema.String,
  name: Schema.String,
  /** Job posts asking for it in the window, and their share of all posts. */
  posts: Schema.Number,
  share: Schema.Number,
  /** Its share in the same months a year before, when imported. */
  before: Schema.NullOr(Schema.Number),
  /** People seeking work listing it per job post asking, when both have it. */
  perJob: Schema.NullOr(Schema.Number),
  /** Median stated pay of posts asking for it, last 12 months (10+ posts). */
  payMedian: Schema.NullOr(Schema.Number),
  /** Whether /jobs/trends/:skill has a page for it. */
  tracked: Schema.Boolean,
});
export type SkillMarket = typeof SkillMarket.Type;

/** The signed-in user's resume skills against the market. */
export const SkillsMarket = Schema.Struct({
  window: TrendWindow,
  /** Most asked for first; skills no post asked for come last. */
  skills: Schema.Array(SkillMarket),
});
export type SkillsMarket = typeof SkillsMarket.Type;

/** Your skills in the hiring market. */
export class MyTrendsApi extends HttpApiGroup.make('myTrends')
  .add(
    HttpApiEndpoint.get('skills', '/', {
      success: SkillsMarket,
      error: NoResume,
    })
  )
  .middleware(Authentication)
  .prefix('/me/trends') {}
