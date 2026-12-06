import { HiringMonth } from '@repo/api';
import { HiringTrendsService } from '@repo/hiring-trends';
import { Effect, Schema } from 'effect';
import { Tool, Toolkit } from 'effect/ai';
import { caller, describe, failing, failWith, hints } from './context';

const SITE = 'https://jsonresume.org';

/** One month's "Who is hiring?" thread (/jobs/trends/months/:month). */
export const MonthToolkit = Toolkit.make(
  Tool.make('get_month_trend', {
    description: describe('get_month_trend'),
    parameters: Schema.Struct({
      month: Schema.String.annotate({
        description: 'The thread’s month as YYYY-MM, e.g. "2026-12"',
      }),
    }),
    success: Schema.Struct({ ...HiringMonth.fields, url: Schema.String }),
    ...failing,
  }).annotateMerge(hints('get_month_trend'))
);

/** Needs HiringTrendsService. */
export const MonthHandlers = MonthToolkit.toLayer(
  Effect.gen(function* () {
    const trends = yield* HiringTrendsService;
    return {
      get_month_trend: ({ month }) =>
        Effect.gen(function* () {
          yield* caller;
          const page = yield* trends
            .month(month.trim())
            .pipe(
              Effect.catchTag('MonthNotTracked', () =>
                Effect.flatMap(trends.months, (months) =>
                  failWith(
                    `No thread read for "${month}". Months are YYYY-MM; these have one: ${months.join(
                      ', '
                    )}.`,
                    'not_tracked'
                  )
                )
              )
            );
          return { ...page, url: `${SITE}/jobs/trends/months/${page.month}` };
        }),
    };
  })
);
