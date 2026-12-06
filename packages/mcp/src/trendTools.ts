import {
  CountryTrend,
  HiringTrends,
  IndustryTrend,
  SeekingPost,
  SkillsMarket,
  SkillTrend,
} from '@repo/api';
import { Accounts } from '@repo/accounts';
import {
  countrySlug,
  HiringTrendsService,
  industrySlug,
  resumeSkillNames,
  seekingPost,
  skillSlug,
} from '@repo/hiring-trends';
import { PreferenceStore } from '@repo/jobs';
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
  }).annotateMerge(hints('get_skill_trend')),
  Tool.make('get_industry_trend', {
    description: describe('get_industry_trend'),
    parameters: Schema.Struct({
      industry: Schema.String.annotate({
        description:
          'An industry by name or key: "fintech", "AI", "developer tools", "healthcare"',
      }),
    }),
    success: Schema.Struct({ ...IndustryTrend.fields, url: Schema.String }),
    ...failing,
  }).annotateMerge(hints('get_industry_trend')),
  Tool.make('get_country_trend', {
    description: describe('get_country_trend'),
    parameters: Schema.Struct({
      country: Schema.String.annotate({
        description:
          'A country by name, ISO code or alias: "India", "DE", "UK", "USA"',
      }),
    }),
    success: Schema.Struct({ ...CountryTrend.fields, url: Schema.String }),
    ...failing,
  }).annotateMerge(hints('get_country_trend')),
  Tool.make('get_my_skills_market', {
    description: describe('get_my_skills_market'),
    parameters: Tool.EmptyParams,
    success: SkillsMarket,
    ...failing,
  }).annotateMerge(hints('get_my_skills_market')),
  Tool.make('get_my_seeking_post', {
    description: describe('get_my_seeking_post'),
    parameters: Tool.EmptyParams,
    success: SeekingPost,
    ...failing,
  }).annotateMerge(hints('get_my_seeking_post'))
);

/** Needs HiringTrendsService, Accounts and PreferenceStore. */
export const TrendHandlers = TrendToolkit.toLayer(
  Effect.gen(function* () {
    const trends = yield* HiringTrendsService;
    const accounts = yield* Accounts;
    const preferences = yield* PreferenceStore;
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
      get_industry_trend: ({ industry }) =>
        Effect.gen(function* () {
          yield* caller;
          const trend = yield* trends
            .industry(industry)
            .pipe(
              Effect.catchTag('IndustryNotTracked', () =>
                failWith(
                  `Too few "Who is hiring?" posts come from "${industry}" companies to show a trend, or it isn't an industry we read. get_hiring_trends lists the industries with their share of posts.`,
                  'not_tracked'
                )
              )
            );
          return {
            ...trend,
            url: `${SITE}/jobs/trends/industries/${industrySlug(trend.key)}`,
          };
        }),
      get_country_trend: ({ country }) =>
        Effect.gen(function* () {
          yield* caller;
          const trend = yield* trends
            .country(country)
            .pipe(
              Effect.catchTag('CountryNotTracked', () =>
                failWith(
                  `Too few people in "${country}" seek work, and too few job posts are based there, to show a trend, or it isn't a country we know. get_hiring_trends lists the countries with a page (\`countries\`) and the posts open to each (\`reach\`).`,
                  'not_tracked'
                )
              )
            );
          return {
            ...trend,
            url: `${SITE}/jobs/trends/countries/${countrySlug(trend.code)}`,
          };
        }),
      get_my_skills_market: () =>
        Effect.gen(function* () {
          const user = yield* caller;
          const { resume } = yield* accounts.currentResume(user.id);
          const names = resumeSkillNames(resume);
          if (names.length === 0)
            return yield* failWith(
              'Your resume lists no skills yet: add a skills section (update_resume_section) first.',
              'no_skills'
            );
          return yield* trends.market(names);
        }),
      get_my_seeking_post: () =>
        Effect.gen(function* () {
          const user = yield* caller;
          const { resume } = yield* accounts.currentResume(user.id);
          if (resume === null)
            return yield* failWith(
              'You have no resume yet: save one (save_resume) first.',
              'no_resume'
            );
          const post = seekingPost(
            resume,
            `${SITE}/@${user.username}`,
            yield* preferences.get(user.id)
          );
          return { ...post, thread: yield* trends.seekersThread };
        }),
    };
  })
);
