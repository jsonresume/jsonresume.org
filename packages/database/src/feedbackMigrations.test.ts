import { Effect } from 'effect';
import { SqlClient } from 'effect/sql';
import { expect, it } from 'vitest';
import { feedbackMigrations } from './feedbackMigrations';
import { TestDatabase } from './testing';

it('keeps the last of an account’s uncommented answers within a day', async () => {
  const rows = await Effect.runPromise(
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      const [ada] = yield* sql<{ id: string }>`
        INSERT INTO app.users (email) VALUES ('ada@example.com') RETURNING id`;
      const [bo] = yield* sql<{ id: string }>`
        INSERT INTO app.users (email) VALUES ('bo@example.com') RETURNING id`;
      const answer = (
        label: string,
        user: string | null,
        at: string,
        more: { question?: string; source?: string; comment?: string } = {}
      ) => sql`
        INSERT INTO app.feedback (question, score, path, user_id, source, comment, created_at)
        VALUES (${more.question ?? 'q1'}, 'sad', ${label}, ${user}::uuid,
          ${more.source ?? 'web'}, ${
        more.comment ?? null
      }, ${at}::timestamptz)`;
      const a = ada?.id ?? null;
      yield* answer('a1', a, '2026-12-17T13:17:00Z');
      yield* answer('a2', a, '2026-12-17T13:33:00Z');
      yield* answer('a3', a, '2026-12-17T14:28:00Z');
      // Kept: a comment, another question, the agent, a week later,
      // another account, and anonymous answers.
      yield* answer('commented', a, '2026-12-17T13:00:00Z', {
        comment: 'words',
      });
      yield* answer('q2', a, '2026-12-17T13:20:00Z', { question: 'q2' });
      yield* answer('mcp', a, '2026-12-17T13:21:00Z', { source: 'mcp' });
      yield* answer('later', a, '2026-12-24T13:00:00Z');
      yield* answer('bo', bo?.id ?? null, '2026-12-17T13:40:00Z');
      yield* answer('anon1', null, '2026-12-17T13:00:00Z');
      yield* answer('anon2', null, '2026-12-17T13:05:00Z');
      const once = feedbackMigrations['43_feedback_one_answer'];
      if (once) yield* once;
      return yield* sql<{ path: string }>`
        SELECT path FROM app.feedback ORDER BY path`;
    }).pipe(Effect.provide(TestDatabase))
  );
  expect(rows.map((r) => r.path)).toEqual([
    'a3',
    'anon1',
    'anon2',
    'bo',
    'commented',
    'later',
    'mcp',
    'q2',
  ]);
});
