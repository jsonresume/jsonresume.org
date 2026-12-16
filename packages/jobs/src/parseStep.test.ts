import { TestDatabase } from '@repo/database/testing';
import { Effect, Layer, Option } from 'effect';
import { SqlClient } from 'effect/sql';
import { describe, expect, it } from 'vitest';
import { JobParser, ParseFailed } from './parser';
import { parsePosts } from './parseStep';
import { JobStore } from './store';
import { posting } from './test/fixtures';

let asked = 0;
const refusing = Layer.succeed(
  JobParser,
  JobParser.of({
    parse: () =>
      Effect.sync(() => asked++).pipe(
        Effect.andThen(
          Effect.fail(
            new ParseFailed({ message: 'Quota exhausted. Check your billing.' })
          )
        )
      ),
  })
);
const working = Layer.succeed(
  JobParser,
  JobParser.of({
    parse: () =>
      Effect.succeed(Option.some(posting({ title: 'Platform Engineer' }))),
  })
);

const html =
  'Acme | Platform Engineer | Berlin, Germany | ONSITE | Full-time<p>We run Kubernetes.';

describe('parsing while the model account refuses', () => {
  it('reads new posts by rules, then by the model once it works', async () => {
    const stats: Record<string, number> = {};
    const count = (key: string, n = 1) =>
      Effect.sync(() => {
        stats[key] = (stats[key] ?? 0) + n;
      });
    const layer = JobStore.layer.pipe(Layer.provideMerge(TestDatabase));
    const result = await Effect.runPromise(
      Effect.gen(function* () {
        const store = yield* JobStore;
        const sql = yield* SqlClient.SqlClient;
        yield* store.addPosts([
          { id: 1, threadId: 9, author: 'a', html, postedAt: new Date() },
          { id: 2, threadId: 9, author: 'b', html, postedAt: new Date() },
        ]);
        const pending = () => store.toParse(10, new Date(0));
        const read = () =>
          sql<{ id: number; parsed_by: string | null; country: string | null }>`
            SELECT id::float8 AS id, parsed_by,
                   parsed->>'countryCode' AS country
            FROM app.jobs ORDER BY id`;

        yield* parsePosts(yield* pending(), 1, count).pipe(
          Effect.provide(refusing)
        );
        const refused = yield* read();
        const again = yield* pending();
        yield* parsePosts(again, 1, count).pipe(Effect.provide(working));
        return { refused, again: again.length, after: yield* read() };
      }).pipe(Effect.provide(layer))
    );
    expect(result.refused).toEqual([
      { id: 1, parsed_by: 'rules', country: 'DE' },
      { id: 2, parsed_by: 'rules', country: 'DE' },
    ]);
    // One refusal is enough: the rest of the run doesn't ask again.
    expect(stats).toMatchObject({ modelRefused: 2, parsedByRules: 2 });
    expect(asked).toBe(1);
    expect(result.again).toBe(2);
    expect(result.after.map((r) => r.parsed_by)).toEqual(['model', 'model']);
    expect(stats.parsed).toBe(2);
  });

  it('reads a rules post again only when the rules read it differently', async () => {
    const stats: Record<string, number> = {};
    const count = (key: string, n = 1) =>
      Effect.sync(() => {
        stats[key] = (stats[key] ?? 0) + n;
      });
    const layer = JobStore.layer.pipe(Layer.provideMerge(TestDatabase));
    const titles = await Effect.runPromise(
      Effect.gen(function* () {
        const store = yield* JobStore;
        const sql = yield* SqlClient.SqlClient;
        yield* store.addPosts([
          { id: 1, threadId: 9, author: 'a', html, postedAt: new Date() },
          { id: 2, threadId: 9, author: 'b', html, postedAt: new Date() },
        ]);
        const pending = () => store.toParse(10, new Date(0));
        yield* parsePosts(yield* pending(), 1, count).pipe(
          Effect.provide(refusing)
        );
        // Post 2 was read by older rules, which got its title wrong.
        yield* sql`UPDATE app.jobs
          SET parsed = jsonb_set(parsed, '{title}', '"Face"') WHERE id = 2`;
        stats.parsedByRules = 0;
        yield* parsePosts(yield* pending(), 1, count).pipe(
          Effect.provide(refusing)
        );
        return yield* sql<{ title: string }>`
          SELECT parsed->>'title' AS title FROM app.jobs ORDER BY id`;
      }).pipe(Effect.provide(layer))
    );
    expect(titles.map((t) => t.title)).toEqual([
      'Platform Engineer',
      'Platform Engineer',
    ]);
    // Post 1 read the same as before: not saved again.
    expect(stats.parsedByRules).toBe(1);
  });
});
