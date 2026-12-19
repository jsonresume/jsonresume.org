import { TestDatabase } from '@repo/database/testing';
import { Effect, Layer } from 'effect';
import { SqlClient } from 'effect/sql';
import { describe, expect, it } from 'vitest';
import { JobBoard } from './board';
import { EmbedFailed, Embedder } from './embedder';
import { JobMatcher } from './matcher';
import { runPipeline } from './pipeline';
import { JobStore } from './store';
import {
  daysAgo,
  FakeEmbedder,
  fakeHackerNews,
  FakeParser,
  post,
} from './test/fixtures';

const october = {
  id: 200,
  title: 'Ask HN: Who is hiring? (October 2026)',
  postedAt: daysAgo(20),
};
const september = {
  id: 100,
  title: 'Ask HN: Who is hiring? (September 2026)',
  postedAt: daysAgo(50),
};

/** `paperDays`: how old Paperco's only post is (over 62, it has closed). */
const setup = (
  paperDays = 49,
  embedder: Layer.Layer<Embedder> = FakeEmbedder
) => {
  const hn = {
    threads: [october, september],
    posts: {
      100: [
        post(101, 100, 'Backend Engineer | Acme | Go Postgres', daysAgo(50)),
        post(102, 100, 'Designer | Paperco | Figma', daysAgo(paperDays)),
      ],
      200: [
        post(
          201,
          200,
          'Backend Engineer | Acme, Inc. | Go Postgres',
          daysAgo(20)
        ),
        post(
          202,
          200,
          'Frontend Engineer | Webby (YC W21) | React TypeScript CSS',
          daysAgo(19)
        ),
        post(203, 200, 'unparseable rambling', daysAgo(19)),
        post(204, 200, 'SEEKING WORK | seeking work, remote', daysAgo(19)),
      ],
    },
  };
  const layer = Layer.mergeAll(
    JobStore.layer,
    JobBoard.layer,
    JobMatcher.layer
  ).pipe(
    Layer.provideMerge(
      Layer.mergeAll(fakeHackerNews(hn), FakeParser, embedder, TestDatabase)
    )
  );
  return { hn, layer };
};

const run = runPipeline({
  threads: 2,
  parseLimit: 100,
  days: 120,
  concurrency: 2,
});

describe('the jobs pipeline', () => {
  it('imports, parses, embeds and folds reposts into one family', async () => {
    const { layer } = setup();
    const result = await Effect.runPromise(
      Effect.gen(function* () {
        const stats = yield* run;
        const board = yield* (yield* JobBoard).board;
        const status = yield* (yield* JobBoard).status;
        return { stats, board, status };
      }).pipe(Effect.provide(layer))
    );
    expect(result.stats).toMatchObject({
      fetched: 6,
      added: 6,
      parsed: 4,
      notJobs: 1,
      parseFailed: 1,
      embedded: 4,
      families: 1,
    });
    // Acme's repost shows once, as the newest post, in its second month.
    expect(result.board.jobs.map((j) => [j.id, j.months])).toEqual([
      [202, 1],
      [201, 2],
      [102, 1],
    ]);
    expect(result.board.thread).toEqual({
      id: 200,
      title: expect.stringMatching(/^Ask HN: Who is hiring\? \(/),
    });
    expect(result.status.lastRun?.ok).toBe(true);
    expect(result.status.open).toBe(3);
  });

  it('adds nothing twice, retries failures, and drops deleted posts', async () => {
    const { hn, layer } = setup();
    const result = await Effect.runPromise(
      Effect.gen(function* () {
        yield* run;
        hn.posts[200] = (hn.posts[200] ?? []).filter((p) => p.id !== 202);
        const again = yield* run;
        const sql = yield* SqlClient.SqlClient;
        const attempts = yield* sql<{ parse_attempts: number }>`
          SELECT parse_attempts FROM app.jobs WHERE id = 203`;
        const board = yield* (yield* JobBoard).board;
        return { again, attempts, board };
      }).pipe(Effect.provide(layer))
    );
    expect(result.again).toMatchObject({
      added: 0,
      removed: 1,
      parsed: 0,
      parseFailed: 1,
    });
    expect(result.attempts[0]?.parse_attempts).toBe(2);
    expect(result.board.jobs.map((j) => j.id)).toEqual([201, 102]);
  });

  it('reads posts by rules once the model account refuses, and keeps them for the model', async () => {
    const { hn, layer } = setup();
    hn.posts[200] = [
      ...(hn.posts[200] ?? []),
      post(205, 200, 'Data Engineer | out of credit', daysAgo(1)),
    ];
    const result = await Effect.runPromise(
      Effect.gen(function* () {
        const first = yield* run;
        const again = yield* run;
        const sql = yield* SqlClient.SqlClient;
        const rows = yield* sql<{
          parse_attempts: number;
          parsed_by: string | null;
          title: string | null;
        }>`
          SELECT parse_attempts, parsed_by, parsed->>'title' AS title
          FROM app.jobs WHERE id = 205`;
        return { first, again, rows };
      }).pipe(Effect.provide(layer))
    );
    expect(result.first.modelRefused).toBeGreaterThanOrEqual(1);
    expect(result.first.parsedByRules).toBeGreaterThanOrEqual(1);
    // Read by rules already: the next run asks the model again, and only that.
    expect(result.again.parsedByRules ?? 0).toBe(0);
    expect(result.again.modelRefused).toBeGreaterThanOrEqual(1);
    expect(result.rows[0]).toEqual({
      parse_attempts: 0,
      parsed_by: 'rules',
      title: 'Data Engineer',
    });
  });

  it('counts jobs the model account refused to embed and still finishes the run', async () => {
    const quota = new EmbedFailed({
      message: 'Quota exhausted. Check billing.',
    });
    const refusing = Layer.succeed(
      Embedder,
      Embedder.of({
        embed: () => Effect.fail(quota),
        embedMany: () => Effect.fail(quota),
      })
    );
    const { layer } = setup(49, refusing);
    const result = await Effect.runPromise(
      Effect.gen(function* () {
        const stats = yield* run;
        const status = yield* (yield* JobBoard).status;
        const board = yield* (yield* JobBoard).board;
        return { stats, status, board };
      }).pipe(Effect.provide(layer))
    );
    expect(result.stats).toMatchObject({
      embedded: 0,
      parsed: 4,
      modelRefused: 4,
      families: 1,
    });
    expect(result.status.lastRun?.ok).toBe(true);
    // Without vectors, Acme's repost is still one role, by its title.
    expect(result.board.jobs.map((j) => [j.id, j.months])).toEqual([
      [202, 1],
      [201, 2],
      [102, 1],
    ]);
  });

  it('serves a job in full, and none for an unknown id', async () => {
    const { layer } = setup();
    const [job, missing] = await Effect.runPromise(
      Effect.gen(function* () {
        yield* run;
        const board = yield* JobBoard;
        return [
          yield* board.job(101),
          yield* Effect.flip(board.job(999)),
        ] as const;
      }).pipe(Effect.provide(layer))
    );
    expect(job).toMatchObject({
      id: 101,
      company: 'Acme',
      closed: true,
      author: 'user101',
      // Acme, Inc.'s open post 201: the company page this one links.
      companyOpen: 1,
      companyPage: true,
    });
    expect(job.post).toEqual(['Backend Engineer | Acme | Go Postgres']);
    expect(missing._tag).toBe('JobNotFound');
  });

  it('finds a company by name however it is written, with its open jobs', async () => {
    const { layer } = setup();
    const [acme, missing] = await Effect.runPromise(
      Effect.gen(function* () {
        yield* run;
        const board = yield* JobBoard;
        return [
          yield* board.company('acme'),
          yield* Effect.flip(board.company('nobody')),
        ] as const;
      }).pipe(Effect.provide(layer))
    );
    expect(acme.slug).toBe('acme-inc');
    expect(acme.company).toMatchObject({
      name: 'Acme, Inc.',
      meta: {
        canonical: 'https://jsonresume.org/api/companies/acme-inc/document',
      },
    });
    expect(acme.jobs.map((j) => j.id)).toEqual([201]);
    expect(missing._tag).toBe('CompanyNotFound');
  });

  it('finds a company from the slug its own name gives', async () => {
    const { layer } = setup();
    const webby = await Effect.runPromise(
      Effect.gen(function* () {
        yield* run;
        return yield* (yield* JobBoard).company('webby-yc-w21');
      }).pipe(Effect.provide(layer))
    );
    expect(webby.slug).toBe('webby-yc-w21');
    expect(webby.jobs.map((j) => j.id)).toEqual([202]);
    expect(webby.past).toBeUndefined();
  });

  it('keeps a company that stopped hiring, with its past roles', async () => {
    const { layer } = setup(70);
    const paperco = await Effect.runPromise(
      Effect.gen(function* () {
        yield* run;
        return yield* (yield* JobBoard).company('paperco');
      }).pipe(Effect.provide(layer))
    );
    expect(paperco.slug).toBe('paperco');
    expect(paperco.jobs).toEqual([]);
    expect(paperco.past?.map((j) => j.id)).toEqual([102]);
    // Open jobs elsewhere like its newest past role, never its own.
    const open = new Set([201, 202]);
    expect(paperco.similar?.length).toBeGreaterThan(0);
    for (const j of paperco.similar ?? []) {
      expect(open.has(j.id)).toBe(true);
      expect(j.company).not.toBe('Paperco');
    }
  });

  it('says which months a company posted in', async () => {
    const { layer } = setup();
    const acme = await Effect.runPromise(
      Effect.gen(function* () {
        yield* run;
        const sql = yield* SqlClient.SqlClient;
        yield* sql`
          INSERT INTO app.hn_threads (id, kind, month, posts)
          VALUES (100, 'hiring', '2026-09', 2), (200, 'hiring', '2026-10', 4)`;
        return yield* (yield* JobBoard).company('acme');
      }).pipe(Effect.provide(layer))
    );
    expect(acme.months).toEqual(['2026-10', '2026-09']);
  });
});
