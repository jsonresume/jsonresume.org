import { Schema } from 'effect';
import { Sector } from './jobVocabulary';

/** One industry in recent "Who is hiring?" posts. */
export const IndustryShare = Schema.Struct({
  key: Sector,
  name: Schema.String,
  /** Posts from companies in it (a company can be in up to three). */
  posts: Schema.Number,
  /** Of the posts that say what the company works on. */
  share: Schema.Number,
  /** Of its posts that say where the work is, those that are remote. */
  remote: Schema.Number,
  /** Median stated pay (annual USD), when ten or more posts state it. */
  payMedian: Schema.NullOr(Schema.Number),
  /** The skills its posts ask for most. */
  skills: Schema.Array(
    Schema.Struct({
      key: Schema.String,
      name: Schema.String,
      /** Whether /jobs/trends/:skill has a page for it. */
      tracked: Schema.Boolean,
    })
  ),
});
export type IndustryShare = typeof IndustryShare.Type;

/**
 * What the hiring companies work on, from the months whose posts have all
 * been read for it (from October 2026).
 */
export const Industries = Schema.Struct({
  from: Schema.String,
  to: Schema.String,
  /** Posts that say what the company works on. */
  posts: Schema.Number,
  industries: Schema.Array(IndustryShare),
});
export type Industries = typeof Industries.Type;
