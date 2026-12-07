import {
  CountryNotTracked,
  type CountryTrend,
  type HiringMonth,
  IndustryNotTracked,
  MonthNotTracked,
  SkillNotTracked,
  type HiringTrends,
  type IndustryTrend,
  type Sector,
  type SkillsMarket,
  type SkillTrend,
} from '@repo/api';
import { Explore } from '@repo/explore';
import { skillKey } from '@repo/jobs';
import { Clock, Context, Duration, Effect, Layer, Option } from 'effect';
import { SqlClient } from 'effect/sql';
import { countryCodeFor, countryName } from './countries';
import { countryTrend } from './countryTrend';
import { hiringMonth } from './hiringMonth';
import { skillsMarket } from './market';
import { industryKeyOf, industryTrend } from './industryTrend';
import { namedCountry, namedIndustry, namedSkill } from './names';
import { industryPages, loadSnapshot, type Snapshot } from './snapshot';
import { skillTrend } from './skillTrend';
import { slugName } from './slug';
import { monthThreads, newestSeekersThread } from './threads';

/** Threads change a few times a day at most: read them hourly. */
const FRESH = Duration.toMillis(Duration.hours(1));

/** Hiring trends from every imported "Who is hiring?" thread. */
export class HiringTrendsService extends Context.Service<
  HiringTrendsService,
  {
    readonly overview: Effect.Effect<HiringTrends>;
    /** One skill, by its slug (skillSlug) or name. */
    skill(slug: string): Effect.Effect<SkillTrend, SkillNotTracked>;
    /** Skills with a page, for the sitemap and links. */
    readonly skillKeys: Effect.Effect<ReadonlyArray<string>>;
    /** One industry, by its slug, key or name ("developer-tools", "Fintech"). */
    industry(slug: string): Effect.Effect<IndustryTrend, IndustryNotTracked>;
    /** Industries with a page, biggest first. */
    readonly industryKeys: Effect.Effect<ReadonlyArray<Sector>>;
    /** One country, by its slug, code or name ("india", "GB", "USA"). */
    country(slug: string): Effect.Effect<CountryTrend, CountryNotTracked>;
    /** Countries with a page (ISO codes), most people seeking work first. */
    readonly countryCodes: Effect.Effect<ReadonlyArray<string>>;
    /** A resume's skills (names and keywords) in the market. */
    market(names: ReadonlyArray<string>): Effect.Effect<SkillsMarket>;
    /** Months read in full, oldest first ("2026-12"): each has a page. */
    readonly months: Effect.Effect<ReadonlyArray<string>>;
    /** One month's thread, "2026-12". */
    month(month: string): Effect.Effect<HiringMonth, MonthNotTracked>;
    /** The newest "Who wants to be hired?" thread imported, if any. */
    readonly seekersThread: Effect.Effect<{
      month: string;
      url: string;
    } | null>;
  }
>()('@repo/hiring-trends/HiringTrends') {
  static readonly layer = Layer.effect(
    HiringTrendsService,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      const explore = yield* Effect.serviceOption(Explore);
      let snapshot: Snapshot | undefined;

      /** Public resumes listing each skill (Explore's index), when there is one. */
      const resumeSkills = Option.match(explore, {
        onNone: () => Effect.succeed(new Map<string, number>()),
        onSome: (e) =>
          Effect.map(e.listings, (people) => {
            const counts = new Map<string, number>();
            for (const person of people)
              for (const key of new Set(person.skills.map(skillKey)))
                counts.set(key, (counts.get(key) ?? 0) + 1);
            return counts;
          }),
      });

      const read = Effect.gen(function* () {
        const now = yield* Clock.currentTimeMillis;
        if (snapshot && now - snapshot.at < FRESH) return snapshot;
        snapshot = yield* loadSnapshot(now, yield* resumeSkills).pipe(
          Effect.provideService(SqlClient.SqlClient, sql)
        );
        return snapshot;
      }).pipe(Effect.withSpan('HiringTrends.read'));

      return HiringTrendsService.of({
        overview: Effect.map(read, (s) => s.overview),
        skill: (slug) =>
          Effect.flatMap(read, (s) => {
            const key = skillKey(slugName(slug));
            const trend = skillTrend(
              s.posts,
              key,
              s.asOfDay,
              s.resumes.get(key) ?? 0,
              s.seekers,
              s.years,
              (k) => s.trackedSet.has(k),
              s.mentions
            );
            return trend
              ? Effect.succeed(namedSkill(trend, s.names))
              : Effect.fail(new SkillNotTracked({ key }));
          }),
        skillKeys: Effect.map(read, (s) => s.tracked),
        industryKeys: Effect.map(read, industryPages),
        industry: (slug) =>
          Effect.flatMap(read, (s) => {
            const key = industryKeyOf(slug);
            const trend =
              key && industryPages(s).includes(key)
                ? industryTrend(
                    s.posts,
                    key,
                    s.overview.months,
                    s.window,
                    (k) => s.trackedSet.has(k)
                  )
                : undefined;
            return trend
              ? Effect.succeed(namedIndustry(trend, s.names))
              : Effect.fail(new IndustryNotTracked({ key: key ?? slug }));
          }),
        countryCodes: Effect.map(read, (s) => s.countries),
        country: (slug) =>
          Effect.flatMap(read, (s) => {
            const code = countryCodeFor(slug, s.countries);
            const trend =
              code &&
              countryTrend(
                s.posts,
                s.seekers,
                code,
                countryName(code),
                s.overview.months,
                s.window,
                (k) => s.trackedSet.has(k)
              );
            return trend
              ? Effect.succeed(namedCountry(trend, s.names))
              : Effect.fail(new CountryNotTracked({ country: slug }));
          }),
        market: (names) =>
          Effect.map(read, (s) =>
            skillsMarket(
              s.posts,
              s.seekers,
              s.asOfDay,
              names,
              new Set(s.tracked),
              s.names
            )
          ),
        seekersThread: newestSeekersThread.pipe(
          Effect.provideService(SqlClient.SqlClient, sql)
        ),
        months: Effect.map(read, (s) => s.overview.months.map((m) => m.month)),
        month: (month) =>
          Effect.gen(function* () {
            const s = yield* read;
            const page = hiringMonth(
              s.posts,
              s.overview,
              month,
              (k) => s.trackedSet.has(k),
              s.names,
              s.seekers
            );
            if (!page) return yield* new MonthNotTracked({ month });
            const threads = yield* monthThreads(month).pipe(
              Effect.provideService(SqlClient.SqlClient, sql)
            );
            return { ...page, ...threads };
          }),
      });
    })
  );
}
