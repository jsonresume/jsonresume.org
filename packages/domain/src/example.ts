import { Schema } from 'effect';
import { NonEmptyText, Slug } from './common';

/**
 * An example resume for a job title (/examples/<slug>): a fictional person,
 * written to show what a strong resume for the role looks like.
 */
export const ExampleResume = Schema.Struct({
  slug: Slug,
  /** The job title, as people search for it: "Software Engineer". */
  role: NonEmptyText,
  /** Which kind of work: Technology, Healthcare, … */
  field: NonEmptyText,
  /** Why this one works, for the page's lead. */
  intro: NonEmptyText,
  /** What to copy from it. */
  tips: Schema.Array(NonEmptyText),
  /** The resume itself (JSON Resume). */
  resume: Schema.Record(Schema.String, Schema.Unknown),
  /**
   * A search on the jobs board (/jobs?q=) that usually finds open posts for
   * the role; only for roles "Who is hiring?" asks for often.
   */
  jobs: Schema.optional(NonEmptyText),
});

/** Another example to read next: its page and its job title. */
export interface RelatedExample {
  readonly slug: string;
  readonly role: string;
}
export type ExampleResume = typeof ExampleResume.Type;
