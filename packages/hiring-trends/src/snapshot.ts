import type { HiringTrends, Sector } from '@repo/api';
import { Effect } from 'effect';
import { loadHistory } from './history';
import { loadPosts, loadSeekers } from './load';
import { loadMentionYears } from './mentions';
import type { MentionYear } from './mentionYears';
import { namedTrends } from './names';
import { hiringTrends } from './overview';
import { monthRange, type TrendPost } from './post';
import { type SeekerYear, seekerYears } from './seekerYears';
import { skillCounts } from './skills';
import { MIN_POSTS } from './skillTrend';
import { MIN_INDUSTRY_PAGE } from './slug';
import type { SeekerPost } from './supply';

/** Everything the trends read from the threads, loaded once an hour. */
export interface Snapshot {
  at: number;
  posts: ReadonlyArray<TrendPost>;
  asOfDay: number;
  overview: HiringTrends;
  resumes: ReadonlyMap<string, number>;
  seekers: ReadonlyArray<SeekerPost>;
  /** Seekers by year since 2014, counted once per load. */
  years: ReadonlyArray<SeekerYear>;
  /** Job posts naming each skill by year, since 2011. */
  mentions: ReadonlyArray<MentionYear>;
  names: ReadonlyMap<string, string>;
  /** Skills with enough posts for a page, most asked for first. */
  tracked: ReadonlyArray<string>;
  trackedSet: ReadonlySet<string>;
  /** The window's months, and the countries with a page in them. */
  window: ReadonlyArray<string>;
  countries: ReadonlyArray<string>;
}

/** Industries with enough posts in the window for a page. */
export const industryPages = (s: Snapshot): ReadonlyArray<Sector> =>
  (s.overview.industries?.industries ?? [])
    .filter((i) => i.posts >= MIN_INDUSTRY_PAGE)
    .map((i) => i.key);

/** Read every thread and work out the overview, at `now`. */
export const loadSnapshot = (
  now: number,
  resumes: ReadonlyMap<string, number>
) =>
  Effect.gen(function* () {
    const { posts, asOfDay, names } = yield* loadPosts;
    const seekers = yield* loadSeekers;
    const history = yield* loadHistory;
    const mentions = yield* loadMentionYears;
    const tracked = [...skillCounts(posts)]
      .filter(([, n]) => n >= MIN_POSTS)
      .sort((a, b) => b[1] - a[1])
      .map(([key]) => key);
    const overview = namedTrends(
      hiringTrends(posts, asOfDay, new Date(now), seekers, history, mentions),
      names
    );
    const window = monthRange(overview.window.from, overview.window.to);
    const snapshot: Snapshot = {
      at: now,
      posts,
      asOfDay,
      overview,
      names,
      seekers,
      years: seekerYears(seekers),
      mentions,
      resumes,
      tracked,
      trackedSet: new Set(tracked),
      window,
      countries: overview.countries ?? [],
    };
    return snapshot;
  });
