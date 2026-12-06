import { Accounts } from '@repo/accounts';
import { CurrentUser, JsonResumeApi, NoResume } from '@repo/api';
import {
  HiringTrendsService,
  resumeSkillNames,
  seekingPost,
} from '@repo/hiring-trends';
import { PreferenceStore } from '@repo/jobs';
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
        .handle('skill', ({ params }) => trends.skill(params.key))
        .handle('industry', ({ params }) => trends.industry(params.key))
        .handle('country', ({ params }) => trends.country(params.country))
        .handle('month', ({ params }) => trends.month(params.month));
    })
);

/** The signed-in user's resume skills in the market. */
export const MyTrendsHandlers = HttpApiBuilder.group(
  JsonResumeApi,
  'myTrends',
  (handlers) =>
    Effect.gen(function* () {
      const trends = yield* HiringTrendsService;
      const accounts = yield* Accounts;
      const preferences = yield* PreferenceStore;
      return handlers
        .handle('skills', () =>
          Effect.gen(function* () {
            const user = yield* CurrentUser;
            const { resume } = yield* accounts.currentResume(user.id);
            const names = resumeSkillNames(resume);
            if (names.length === 0) return yield* new NoResume();
            return yield* trends.market(names);
          })
        )
        .handle('seekingPost', () =>
          Effect.gen(function* () {
            const user = yield* CurrentUser;
            const { resume } = yield* accounts.currentResume(user.id);
            if (resume === null) return yield* new NoResume();
            const post = seekingPost(
              resume,
              `https://jsonresume.org/@${user.username}`,
              yield* preferences.get(user.id)
            );
            return { ...post, thread: yield* trends.seekersThread };
          })
        );
    })
);
