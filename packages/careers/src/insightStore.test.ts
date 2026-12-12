import { TestDatabase } from '@repo/database/testing';
import { Effect, Option } from 'effect';
import { SqlClient } from 'effect/sql';
import { expect, it } from 'vitest';
import { insightStore, KEEP_DAYS } from './insightStore';

const reading = {
  model: 'test',
  level: 'senior' as const,
  strengths: [],
  roles: {},
  foundations: [],
  evidence: [],
};

const run = <A, E>(effect: Effect.Effect<A, E, SqlClient.SqlClient>) =>
  Effect.runPromise(Effect.provide(effect, TestDatabase));

const keys = (sql: SqlClient.SqlClient) =>
  sql<{ resume_key: string }>`
    SELECT resume_key FROM app.resume_insights ORDER BY resume_key
  `.pipe(Effect.map((rows) => rows.map((r) => r.resume_key)));

const age = (sql: SqlClient.SqlClient, key: string, days: number) =>
  sql`
    UPDATE app.resume_insights SET used_at = now() - make_interval(days => ${days})
    WHERE resume_key = ${key}
  `;

it(`drops readings unused for ${KEEP_DAYS} days when one is saved`, async () => {
  const left = await run(
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      const store = insightStore(sql);
      yield* store.save('old', reading);
      yield* store.save('recent', reading);
      yield* age(sql, 'old', KEEP_DAYS + 1);
      yield* age(sql, 'recent', KEEP_DAYS - 1);
      yield* store.save('new', reading);
      return yield* keys(sql);
    })
  );
  expect(left).toEqual(['new', 'recent']);
});

it('keeps a reading that is still being read', async () => {
  const left = await run(
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      const store = insightStore(sql);
      yield* store.save('used', reading);
      yield* age(sql, 'used', KEEP_DAYS - 1);
      const found = yield* store.load('used');
      expect(Option.isSome(found)).toBe(true);
      // Loading marked it used today, so another save keeps it.
      yield* sql`
        UPDATE app.resume_insights SET used_at = used_at - make_interval(days => 2)
        WHERE resume_key = 'used'
      `;
      yield* store.save('other', reading);
      return yield* keys(sql);
    })
  );
  expect(left).toEqual(['other', 'used']);
});
