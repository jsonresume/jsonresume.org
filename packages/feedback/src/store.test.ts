// @vitest-environment node
import { TestDatabase } from '@repo/database/testing';
import { Effect, Layer, Schema } from 'effect';
import { SqlClient } from 'effect/sql';
import { describe, expect, it } from 'vitest';
import { Feedback } from './store';

const layer = Feedback.layer.pipe(Layer.provideMerge(TestDatabase));
const run = <A, E>(
  effect: Effect.Effect<A, E, Feedback | SqlClient.SqlClient>
) => Effect.runPromise(effect.pipe(Effect.provide(layer)));

const Row = Schema.Array(
  Schema.Struct({
    score: Schema.String,
    comment: Schema.NullOr(Schema.String),
    path: Schema.NullOr(Schema.String),
    source: Schema.String,
    commented: Schema.Boolean,
  })
);

describe('Feedback', () => {
  it('keeps a face, then one comment on it', () =>
    run(
      Effect.gen(function* () {
        const feedback = yield* Feedback;
        const sql = yield* SqlClient.SqlClient;
        const id = yield* feedback.answer({
          question: 'q1',
          score: 'okay',
          path: '/jobs',
          userId: null,
          source: 'web',
        });
        expect(id).toMatch(/^[0-9a-f-]{36}$/);
        expect(yield* feedback.comment(id, 'More remote jobs')).toBe(true);
        expect(yield* feedback.comment(id, 'Replaced?')).toBe(false);
        expect(yield* feedback.comment('not-an-id', 'x')).toBe(false);
        expect(
          yield* feedback.comment('00000000-0000-4000-8000-000000000000', 'x')
        ).toBe(false);
        const rows = yield* sql`
          SELECT score, comment, path, source,
            commented_at IS NOT NULL AS commented
          FROM app.feedback
        `.pipe(Effect.flatMap(Schema.decodeUnknownEffect(Row)));
        expect(rows).toEqual([
          {
            score: 'okay',
            comment: 'More remote jobs',
            path: '/jobs',
            source: 'web',
            commented: true,
          },
        ]);
      })
    ));

  it('keeps an agent’s answer with its comment at once', () =>
    run(
      Effect.gen(function* () {
        const feedback = yield* Feedback;
        const sql = yield* SqlClient.SqlClient;
        yield* feedback.answer({
          question: 'q1',
          score: 'happy',
          path: null,
          userId: null,
          source: 'mcp',
          comment: 'Works well from Claude',
        });
        const rows = yield* sql`
          SELECT score, comment, path, source,
            commented_at IS NOT NULL AS commented
          FROM app.feedback
        `.pipe(Effect.flatMap(Schema.decodeUnknownEffect(Row)));
        expect(rows).toEqual([
          {
            score: 'happy',
            comment: 'Works well from Claude',
            path: null,
            source: 'mcp',
            commented: true,
          },
        ]);
      })
    ));

  it('keeps leave to reply only on an answer with an account', () =>
    run(
      Effect.gen(function* () {
        const feedback = yield* Feedback;
        const sql = yield* SqlClient.SqlClient;
        const id = yield* feedback.answer({
          question: 'q1',
          score: 'sad',
          path: '/',
          userId: null,
          source: 'web',
        });
        // Signed out: there is no one to reply to, whatever was sent.
        expect(yield* feedback.comment(id, 'Broken', true)).toBe(true);
        const rows = yield* sql`SELECT reply_ok FROM app.feedback`;
        expect(rows).toEqual([{ reply_ok: false }]);
      })
    ));

  it('keeps one answer per account and question, and every comment', () =>
    run(
      Effect.gen(function* () {
        const feedback = yield* Feedback;
        const sql = yield* SqlClient.SqlClient;
        const [user] = yield* sql<{ id: string }>`
          INSERT INTO app.users (email) VALUES ('ada@example.com') RETURNING id`;
        const userId = user?.id ?? null;
        const face = (score: 'sad' | 'okay', question = 'q1') =>
          feedback.answer({
            question,
            score,
            path: '/dashboard',
            userId,
            source: 'web',
          });
        const first = yield* face('sad');
        expect(yield* face('okay')).toBe(first);
        expect(yield* feedback.comment(first, 'Needs dark mode')).toBe(true);
        // The commented answer stays; a later face is a new answer.
        const after = yield* face('sad');
        expect(after).not.toBe(first);
        yield* face('okay', 'q2');
        yield* feedback.answer({
          question: 'q1',
          score: 'okay',
          path: null,
          userId,
          source: 'mcp',
          comment: 'From Claude',
        });
        const rows = yield* sql<{ question: string; score: string }>`
          SELECT question, score FROM app.feedback ORDER BY question, score`;
        expect(rows).toEqual([
          { question: 'q1', score: 'okay' },
          { question: 'q1', score: 'okay' },
          { question: 'q1', score: 'sad' },
          { question: 'q2', score: 'okay' },
        ]);
        // A day later, or from an agent, it is a new answer.
        yield* sql`UPDATE app.feedback SET created_at = now() - interval '2 days'
          WHERE question = 'q2'`;
        const old = yield* face('okay', 'q2');
        const agent = yield* feedback.answer({
          question: 'q2',
          score: 'sad',
          path: null,
          userId,
          source: 'mcp',
        });
        expect(agent).not.toBe(old);
        const q2 =
          yield* sql`SELECT count(*)::int AS n FROM app.feedback WHERE question = 'q2'`;
        expect(q2).toEqual([{ n: 3 }]);
        // Signed out, each answer is its own.
        const anon = {
          question: 'q1',
          score: 'sad',
          path: null,
          userId: null,
          source: 'web',
        } as const;
        expect(yield* feedback.answer(anon)).not.toBe(
          yield* feedback.answer(anon)
        );
      })
    ));
});
