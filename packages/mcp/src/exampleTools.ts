import { exampleIndex, loadExample } from '@repo/content/documents';
import { ExampleResume } from '@repo/domain';
import { Effect, Schema } from 'effect';
import { Tool, Toolkit } from 'effect/ai';
import { describe, failing, failWith, hints } from './context';

const SITE = 'https://jsonresume.org';

const ExampleEntry = Schema.Struct({
  slug: Schema.String,
  role: Schema.String,
  field: Schema.String,
  url: Schema.String,
});

/** The example resumes (/examples): one per job, to start from or learn from. */
export const ExampleToolkit = Toolkit.make(
  Tool.make('list_examples', {
    description: describe('list_examples'),
    parameters: Schema.Struct({
      field: Schema.optional(
        Schema.String.annotate({
          description: 'Only this field, e.g. "Technology" or "Healthcare"',
        })
      ),
    }),
    success: Schema.Struct({
      examples: Schema.Array(ExampleEntry),
      fields: Schema.Array(Schema.String),
    }),
    ...failing,
  }).annotateMerge(hints('list_examples')),
  Tool.make('get_example', {
    description: describe('get_example'),
    parameters: Schema.Struct({
      slug: Schema.String.annotate({
        description:
          'The example’s slug from list_examples, e.g. "data-engineer"',
      }),
    }),
    success: Schema.Struct({
      ...ExampleResume.fields,
      url: Schema.String,
      startUrl: Schema.String,
    }),
    ...failing,
  }).annotateMerge(hints('get_example'))
);

const fold = (s: string) => s.trim().toLowerCase();

export const ExampleHandlers = ExampleToolkit.toLayer({
  list_examples: ({ field }) =>
    Effect.sync(() => {
      const all = exampleIndex();
      const fields = [...new Set(all.map((e) => e.field))];
      const shown = field
        ? all.filter((e) => fold(e.field) === fold(field))
        : all;
      return {
        examples: shown.map((e) => ({
          ...e,
          url: `${SITE}/examples/${e.slug}`,
        })),
        fields,
      };
    }),
  get_example: ({ slug }) =>
    Effect.promise(() => loadExample(fold(slug))).pipe(
      Effect.flatMap((found) =>
        found
          ? Effect.succeed({
              ...found,
              url: `${SITE}/examples/${found.slug}`,
              startUrl: `${SITE}/start?example=${found.slug}`,
            })
          : Effect.fail(
              failWith(
                `No example "${slug}". list_examples gives the slugs.`,
                'not_found'
              )
            )
      )
    ),
});
