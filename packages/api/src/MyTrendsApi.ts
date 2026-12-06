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

/**
 * The user's "Who wants to be hired?" post, in the thread's format, from
 * their resume and job preferences, ready to paste.
 */
export const SeekingPost = Schema.Struct({
  text: Schema.String,
  /** Template lines left blank for them to fill in. */
  gaps: Schema.Array(
    Schema.Literals(['location', 'remote', 'relocate', 'technologies', 'email'])
  ),
  /** The newest "Who wants to be hired?" thread, when one is imported. */
  thread: Schema.NullOr(
    Schema.Struct({ month: Schema.String, url: Schema.String })
  ),
});
export type SeekingPost = typeof SeekingPost.Type;

/** Your skills in the hiring market, and your post for people seeking work. */
export class MyTrendsApi extends HttpApiGroup.make('myTrends')
  .add(
    HttpApiEndpoint.get('skills', '/', {
      success: SkillsMarket,
      error: NoResume,
    }),
    HttpApiEndpoint.get('seekingPost', '/seeking-post', {
      success: SeekingPost,
      error: NoResume,
    })
  )
  .middleware(Authentication)
  .prefix('/me/trends') {}
