import { JsonResumeApi } from '@repo/api';
import { HiringTrendsService } from '@repo/hiring-trends';
import { Effect } from 'effect';
import { HttpApiBuilder } from 'effect/http-api';

/** Hiring trends from Hacker News "Who is hiring?", open to everyone. */
export const TrendsHandlers = HttpApiBuilder.group(
  JsonResumeApi,
  'trends',
  (handlers) =>
    Effect.gen(function* () {
      const trends = yield* HiringTrendsService;
      return handlers
        .handle('overview', () => trends.overview)
        .handle('skill', ({ params }) => trends.skill(params.key));
    })
);
