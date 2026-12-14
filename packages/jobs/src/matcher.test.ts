import { TestDatabase } from '@repo/database/testing';
import { Deferred, Effect, Layer } from 'effect';
import { SqlClient } from 'effect/sql';
import { expect, it } from 'vitest';
import { EmbedFailed, Embedder } from './embedder';
import { JobFitter } from './fitter';
import { fitScore, JobMatcher } from './matcher';
import { runPipeline } from './pipeline';
import { JobStore } from './store';
import {
  daysAgo,
  FakeEmbedder,
  fakeFitter,
  fakeHackerNews,
  FakeParser,
  post,
  wordVector,
} from './test/fixtures';

const thread = {
  id: 1,
  title: 'Ask HN: Who is hiring? (October 2026)',
  postedAt: daysAgo(10),
};
const hn = {
  threads: [thread],
  posts: {
    1: [
      post(11, 1, 'Rust Engineer | Ferrous | Rust Tokio Linux', daysAgo(9)),
      post(12, 1, 'React Engineer | Webby | React TypeScript CSS', daysAgo(9)),
      post(13, 1, 'Data Scientist | Numbers | Python Pandas SQL', daysAgo(9)),
    ],
  },
};
const layer = Layer.mergeAll(JobStore.layer, JobMatcher.layer).pipe(
  Layer.provideMerge(
    Layer.mergeAll(fakeHackerNews(hn), FakeParser, FakeEmbedder, TestDatabase)
  )
);
const resume = {
  basics: { label: 'Frontend developer' },
  skills: [{ name: 'React', keywords: ['TypeScript', 'CSS'] }],
};

it('ranks open jobs against a resume, and remembers marks', async () => {
  const [first, marked, none] = await Effect.runPromise(
    Effect.gen(function* () {
      yield* runPipeline({
        threads: 1,
        parseLimit: 10,
        days: 120,
        concurrency: 1,
      });
      const sql = yield* SqlClient.SqlClient;
      const [user] = yield* sql<{ id: string }>`
        INSERT INTO app.users (email) VALUES ('a@example.com') RETURNING id`;
      const userId = user?.id ?? '';
      const matcher = yield* JobMatcher;
      const first = yield* matcher.matches(userId, resume);
      yield* matcher.mark(userId, 12, 'applied');
      yield* matcher.mark(userId, 13, 'not_interested');
      yield* matcher.mark(userId, 13, null);
      const marked = yield* matcher.matches(userId, resume);
      const none = yield* Effect.flip(matcher.matches(userId, {}));
      return [first, marked, none] as const;
    }).pipe(Effect.provide(layer))
  );
  expect(first[0]?.company).toBe('Webby');
  expect(first.map((j) => j.mark)).toEqual([null, null, null]);
  expect(marked.find((j) => j.id === 12)?.mark).toBe('applied');
  expect(marked.find((j) => j.id === 13)?.mark).toBe(null);
  expect(none._tag).toBe('NoResume');
});

it('has the model judge jobs for a signed-in user, once per resume', async () => {
  const asked: number[] = [];
  const judged = Layer.mergeAll(JobStore.layer, JobMatcher.layer).pipe(
    Layer.provideMerge(
      Layer.mergeAll(
        fakeHackerNews(hn),
        FakeParser,
        FakeEmbedder,
        fakeFitter(['Rust'], asked),
        TestDatabase
      )
    )
  );
  const [signedIn, again, anonymous] = await Effect.runPromise(
    Effect.gen(function* () {
      yield* runPipeline({
        threads: 1,
        parseLimit: 10,
        days: 120,
        concurrency: 1,
      });
      const sql = yield* SqlClient.SqlClient;
      const [user] = yield* sql<{ id: string }>`
        INSERT INTO app.users (email) VALUES ('b@example.com') RETURNING id`;
      const matcher = yield* JobMatcher;
      const signedIn = yield* matcher.matches(user?.id ?? '', resume);
      const again = yield* matcher.matches(user?.id ?? '', resume);
      const anonymous = yield* matcher.rank(resume);
      return [signedIn, again, anonymous] as const;
    }).pipe(Effect.provide(judged))
  );
  // The model's judgement outranks the embeddings' (which prefer Webby).
  expect(signedIn[0]).toMatchObject({
    company: 'Ferrous',
    score: 90,
    role: 'Rust role',
    why: 'Knows Rust',
  });
  expect(again).toEqual(signedIn);
  expect(asked.sort()).toEqual([11, 12, 13]);
  expect(anonymous[0]?.row.posting.company).toBe('Webby');
  expect(anonymous[0]?.why).toBe(null);
});

it('leaves out jobs the candidate can’t take where they live', async () => {
  const ranked = await Effect.runPromise(
    Effect.gen(function* () {
      yield* runPipeline({
        threads: 1,
        parseLimit: 10,
        days: 120,
        concurrency: 1,
      });
      const matcher = yield* JobMatcher;
      // The fake posts are offices in Germany.
      const there = yield* matcher.rank({
        ...resume,
        basics: { ...resume.basics, location: { countryCode: 'DE' } },
      });
      const away = yield* matcher.rank({
        ...resume,
        basics: { ...resume.basics, location: { countryCode: 'AU' } },
      });
      return [there.length, away.length];
    }).pipe(Effect.provide(layer))
  );
  expect(ranked).toEqual([3, 0]);
});

it('turns a cosine into a 0 to 100 fit', () => {
  expect(fitScore(0.1)).toBe(0);
  expect(fitScore(0.5)).toBe(50);
  expect(fitScore(0.9)).toBe(100);
});

it('answers with embeddings while the model is still judging, then with its fits', async () => {
  const asked: number[] = [];
  // A fitter that takes its time: it answers once the gate opens.
  const gate = Effect.runSync(Deferred.make<void>());
  const slow = Layer.succeed(
    JobFitter,
    JobFitter.of({
      fit: (_, jobs) =>
        Deferred.await(gate).pipe(
          Effect.andThen(
            Effect.sync(() => {
              asked.push(...jobs.map((j) => j.id));
              return jobs.map((j) => ({
                id: j.id,
                score: 77,
                role: 'Engineer',
                why: 'Judged',
              }));
            })
          )
        ),
    })
  );
  const layer = Layer.mergeAll(JobStore.layer, JobMatcher.layer).pipe(
    Layer.provideMerge(
      Layer.mergeAll(
        fakeHackerNews(hn),
        FakeParser,
        FakeEmbedder,
        slow,
        TestDatabase
      )
    )
  );
  const [early, late] = await Effect.runPromise(
    Effect.gen(function* () {
      yield* runPipeline({
        threads: 1,
        parseLimit: 10,
        days: 120,
        concurrency: 1,
      });
      const sql = yield* SqlClient.SqlClient;
      const [user] = yield* sql<{ id: string }>`
        INSERT INTO app.users (email) VALUES ('c@example.com') RETURNING id`;
      const matcher = yield* JobMatcher;
      const early = yield* matcher.rankWithin(resume, user?.id, { wait: 0 });
      yield* Deferred.succeed(gate, undefined);
      const late = yield* matcher.rankWithin(resume, user?.id, {
        wait: '10 seconds',
      });
      return [early, late] as const;
    }).pipe(Effect.provide(layer))
  );
  expect(early.judging).toBe(true);
  expect(early.ranked.every((r) => r.why === null)).toBe(true);
  expect(late.judging).toBe(false);
  expect(late.ranked.every((r) => r.why === 'Judged')).toBe(true);
  // One judging run, shared by both calls.
  expect(asked.sort()).toEqual([11, 12, 13]);
});

it('ranks by the skills shared when the resume cannot be embedded', async () => {
  let down = false;
  const flaky = Layer.succeed(
    Embedder,
    Embedder.of({
      embed: (text) =>
        down
          ? Effect.fail(new EmbedFailed({ message: 'Quota exhausted.' }))
          : Effect.succeed(wordVector(text)),
      embedMany: (texts) => Effect.succeed(texts.map(wordVector)),
    })
  );
  const outage = Layer.mergeAll(JobStore.layer, JobMatcher.layer).pipe(
    Layer.provideMerge(
      Layer.mergeAll(fakeHackerNews(hn), FakeParser, flaky, TestDatabase)
    )
  );
  const ranked = await Effect.runPromise(
    Effect.gen(function* () {
      yield* runPipeline({
        threads: 1,
        parseLimit: 10,
        days: 120,
        concurrency: 1,
      });
      down = true;
      const matcher = yield* JobMatcher;
      return yield* matcher.rank(resume);
    }).pipe(Effect.provide(outage))
  );
  // React, TypeScript and CSS: all of Webby's skills, none of the others'.
  expect(ranked).toHaveLength(3);
  expect(ranked[0]?.row.id).toBe(12);
  expect(ranked[0]?.score).toBeGreaterThan(ranked[1]?.score ?? 0);
});
