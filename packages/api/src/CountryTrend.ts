import { Schema } from 'effect';
import { PayStats, RemoteMix } from './trendParts';

/** A skill as the job posts open to a country ask for it and its people list it. */
const CountrySkill = Schema.Struct({
  key: Schema.String,
  name: Schema.String,
  /** Share of the job posts open to someone there that ask for it. */
  asked: Schema.Number,
  /** Share of the people seeking work there who list it. */
  offered: Schema.Number,
  /** Whether /jobs/trends/:skill has a page for it. */
  tracked: Schema.Boolean,
});

/**
 * One country across "Who is hiring?" and "Who wants to be hired?": the
 * job posts open to someone there (based there, remote for its region, or
 * remote anywhere) against the people there seeking work.
 */
export const CountryTrend = Schema.Struct({
  /** ISO 3166 code, "IN". */
  code: Schema.String,
  name: Schema.String,
  /** The complete months the figures below describe. */
  from: Schema.String,
  to: Schema.String,
  /** Every job post in those months. */
  posts: Schema.Number,
  /** Posts based there (on-site, hybrid or remote). */
  local: Schema.Number,
  /** Remote posts based elsewhere but open to its region. */
  remote: Schema.Number,
  /** Remote posts open anywhere. */
  anywhere: Schema.Number,
  /** All of the above. */
  open: Schema.Number,
  /** "Who wants to be hired?" posts from people there. */
  seekers: Schema.Number,
  /** Of those who say, the share who would relocate. */
  wouldRelocate: Schema.NullOr(Schema.Number),
  /** Each month with posts read in full, oldest first. */
  months: Schema.Array(
    Schema.Struct({
      month: Schema.String,
      open: Schema.Number,
      local: Schema.Number,
      seekers: Schema.Number,
      /** False for the newest thread, still taking posts. */
      complete: Schema.Boolean,
    })
  ),
  /** Where the work is, for the posts based there. */
  localMix: RemoteMix,
  /** Stated pay of posts based there, and of the remote posts open to it. */
  localPay: Schema.NullOr(PayStats),
  remotePay: Schema.NullOr(PayStats),
  /** Most asked for by the posts open to someone there. */
  asked: Schema.Array(CountrySkill),
  /** Most listed by the people there seeking work. */
  offered: Schema.Array(CountrySkill),
  /** Companies hiring there in those months. */
  companies: Schema.Array(
    Schema.Struct({ name: Schema.String, posts: Schema.Number })
  ),
});
export type CountryTrend = typeof CountryTrend.Type;

export class CountryNotTracked extends Schema.TaggedError<CountryNotTracked>()(
  'CountryNotTracked',
  { country: Schema.String },
  { httpApiStatus: 404 }
) {}
