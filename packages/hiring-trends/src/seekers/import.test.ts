import { TestDatabase } from '@repo/database/testing';
import { Effect, Layer } from 'effect';
import { HttpClient, HttpClientResponse } from 'effect/http';
import { SqlClient } from 'effect/sql';
import { describe, expect, it } from 'vitest';
import { loadSeekers } from '../load';
import { importSeekers } from './import';

/** Algolia's answers: the thread list, then each page of a thread. */
const algolia = Layer.succeed(
  HttpClient.HttpClient,
  HttpClient.make((request) => {
    const url = new URL(request.url);
    const body = url.pathname.endsWith('search_by_date')
      ? {
          hits: [
            {
              objectID: '300',
              title: 'Ask HN: Who is hiring? (November 2026)',
              created_at_i: 1793600000,
            },
            {
              objectID: '200',
              title: 'Ask HN: Who wants to be hired? (November 2026)',
              created_at_i: 1793600000,
            },
          ],
        }
      : url.searchParams.get('page') === '0'
      ? {
          nbPages: 2,
          hits: [
            {
              objectID: '201',
              comment_text:
                'Location: Berlin, Germany<p>Remote: Yes<p>Willing to relocate: No<p>Technologies: Rust, Go<p>Email: ada@example.com',
              created_at_i: 1793600100,
            },
            { objectID: '202', created_at_i: 1793600200 },
          ],
        }
      : {
          nbPages: 2,
          hits: [
            {
              objectID: '203',
              comment_text:
                'Location: Pune, India<p>Remote: Yes<p>Technologies: Python',
              created_at_i: 1793600300,
            },
            {
              objectID: '204',
              comment_text: 'Ping me!',
              created_at_i: 1793600400,
            },
          ],
        };
    return Effect.succeed(
      HttpClientResponse.fromWeb(request, Response.json(body))
    );
  })
);

describe('importSeekers', () => {
  it('keeps each post’s facts across pages, skipping deleted and template-less posts', async () => {
    const { result, seekers, stored } = await Effect.gen(function* () {
      const result = yield* importSeekers(2);
      // Again: the same posts are updated, not doubled.
      yield* importSeekers(2);
      const seekers = yield* loadSeekers;
      const sql = yield* SqlClient.SqlClient;
      const stored = yield* sql`SELECT * FROM app.seeker_posts ORDER BY id`;
      return { result, seekers, stored };
    }).pipe(
      Effect.provide(Layer.merge(algolia, TestDatabase)),
      Effect.runPromise
    );
    expect(result).toEqual({ threads: 1, imported: 2 });
    expect(seekers).toEqual([
      {
        month: expect.any(String),
        day: expect.any(Number),
        skills: ['rust', 'go'],
        remote: 'yes',
        relocate: 'no',
        country: 'DE',
      },
      {
        month: expect.any(String),
        day: expect.any(Number),
        skills: ['python'],
        remote: 'yes',
        relocate: 'unspecified',
        country: 'IN',
      },
    ]);
    // Nothing personal is stored.
    expect(JSON.stringify(stored)).not.toMatch(/example|ada/);
  });
});
