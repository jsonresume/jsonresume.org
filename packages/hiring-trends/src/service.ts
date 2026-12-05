import {
  SkillNotTracked,
  type HiringTrends,
  type SkillsMarket,
  type SkillTrend,
} from '@repo/api';
import { Explore } from '@repo/explore';
import { skillKey } from '@repo/jobs';
import { Clock, Context, Duration, Effect, Layer, Option } from 'effect';
import { SqlClient } from 'effect/sql';
import { loadHistory } from './history';
import { loadPosts, loadSeekers } from './load';
import { skillsMarket } from './market';
import { namedSkill, namedTrends } from './names';
import { hiringTrends } from './overview';
import type { TrendPost } from './post';
import { skillCounts } from './skills';
import { MIN_POSTS, skillTrend } from './skillTrend';
import { slugName } from './slug';
import { type SeekerYear, seekerYears } from './seekerYears';
import type { SeekerPost } from './supply';

/** Threads change a few times a day at most: read them hourly. */
const FRESH = Duration.toMillis(Duration.hours(1));

interface Snapshot {
  at: number;
  posts: ReadonlyArray<TrendPost>;
  asOfDay: number;
  overview: HiringTrends;
  resumes: ReadonlyMap<string, number>;
  seekers: ReadonlyArray<SeekerPost>;
  /** Seekers by year since 2014, counted once per load. */
  years: ReadonlyArray<SeekerYear>;
  names: ReadonlyMap<string, string>;
  /** Skills with enough posts for a page, most asked for first. */
  tracked: ReadonlyArray<string>;
  trackedSet: ReadonlySet<string>;
}

/** Hiring trends from every imported "Who is hiring?" thread. */
export class HiringTrendsService extends Context.Service<
  HiringTrendsService,
  {
    readonly overview: Effect.Effect<HiringTrends>;
    /** One skill, by its slug (skillSlug) or name. */
    skill(slug: string): Effect.Effect<SkillTrend, SkillNotTracked>;
    /** Skills with a page, for the sitemap and links. */
    readonly skillKeys: Effect.Effect<ReadonlyArray<string>>;
    /** A resume's skills (names and keywords) in the market. */
    market(names: ReadonlyArray<string>): Effect.Effect<SkillsMarket>;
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
        const { posts, asOfDay, names } = yield* loadPosts.pipe(
          Effect.provideService(SqlClient.SqlClient, sql)
        );
        const seekers = yield* loadSeekers.pipe(
          Effect.provideService(SqlClient.SqlClient, sql)
        );
        const history = yield* loadHistory.pipe(
          Effect.provideService(SqlClient.SqlClient, sql)
        );
        const tracked = [...skillCounts(posts)]
          .filter(([, n]) => n >= MIN_POSTS)
          .sort((a, b) => b[1] - a[1])
          .map(([key]) => key);
        snapshot = {
          at: now,
          posts,
          asOfDay,
          overview: namedTrends(
            hiringTrends(posts, asOfDay, new Date(now), seekers, history),
            names
          ),
          names,
          seekers,
          years: seekerYears(seekers),
          resumes: yield* resumeSkills,
          tracked,
          trackedSet: new Set(tracked),
        };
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
              (k) => s.trackedSet.has(k)
            );
            return trend
              ? Effect.succeed(namedSkill(trend, s.names))
              : Effect.fail(new SkillNotTracked({ key }));
          }),
        skillKeys: Effect.map(read, (s) => s.tracked),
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
      });
    })
  );
}
