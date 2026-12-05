import { HiringTrends, SkillTrend } from '@repo/api';
import { HiringTrendsService, skillSlug } from '@repo/hiring-trends';
import { Effect, Schema } from 'effect';
import { Tool, Toolkit } from 'effect/ai';
import { caller, describe, failing, failWith, hints } from './context';

const SITE = 'https://jsonresume.org';

export const TrendToolkit = Toolkit.make(
  Tool.make('get_hiring_trends', {
    description: describe('get_hiring_trends'),
    parameters: Tool.EmptyParams,
    success: Schema.Struct({ ...HiringTrends.fields, url: Schema.String }),
    ...failing,
  }).annotateMerge(hints('get_hiring_trends')),
  Tool.make('get_skill_trend', {
    description: describe('get_skill_trend'),
    parameters: Schema.Struct({
      skill: Schema.String.annotate({
        description:
          'A skill as people write it: "Rust", "node.js", "Machine Learning"',
      }),
    }),
    success: Schema.Struct({ ...SkillTrend.fields, url: Schema.String }),
    ...failing,
  }).annotateMerge(hints('get_skill_trend'))
);

/** Needs HiringTrendsService. */
export const TrendHandlers = TrendToolkit.toLayer(
  Effect.gen(function* () {
    const trends = yield* HiringTrendsService;
    return {
      get_hiring_trends: () =>
        Effect.gen(function* () {
          yield* caller;
          return { ...(yield* trends.overview), url: `${SITE}/jobs/trends` };
        }),
      get_skill_trend: ({ skill }) =>
        Effect.gen(function* () {
          yield* caller;
          const trend = yield* trends
            .skill(skill)
            .pipe(
              Effect.catchTag('SkillNotTracked', () =>
                failWith(
                  `Too few "Who is hiring?" posts ask for "${skill}" to show a trend. get_hiring_trends lists the skills asked for most.`,
                  'not_tracked'
                )
              )
            );
          return {
            ...trend,
            url: `${SITE}/jobs/trends/${skillSlug(trend.key)}`,
          };
        }),
    };
  })
);
