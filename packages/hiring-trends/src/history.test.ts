import { TestDatabase } from '@repo/database/testing';
import { Effect, Layer } from 'effect';
import { HttpClient, HttpClientResponse } from 'effect/http';
import { describe, expect, it } from 'vitest';
import { countThreads, loadHistory, threadKind, threadMonth } from './history';

describe('threads', () => {
  it('tells the two series apart, and skips the rest', () => {
    expect(threadKind('Ask HN: Who is hiring? (April 2011)')).toBe('hiring');
    expect(threadKind('Ask HN: Who wants to be hired? (July 2014)')).toBe(
      'seekers'
    );
    expect(
      threadKind('Ask HN: Freelancer? Seeking freelancer? (May 2020)')
    ).toBeUndefined();
  });

  it('takes the month from the title, else from when it was posted', () => {
    expect(
      threadMonth('Ask HN: Who is hiring? (April 2011)', new Date('2011-03-31'))
    ).toBe('2011-04');
    expect(
      threadMonth('Ask HN: Who is hiring?', new Date('2012-05-01T15:00:00Z'))
    ).toBe('2012-05');
  });
});

/** Algolia: three stories, then each thread's count. */
const algolia = Layer.succeed(
  HttpClient.HttpClient,
  HttpClient.make((request) => {
    const url = new URL(request.url);
    const body = url.pathname.endsWith('search_by_date')
      ? {
          hits: [
            {
              objectID: '3',
              title: 'Ask HN: Who is hiring? (May 2026)',
              created_at_i: 1777600000,
            },
            {
              objectID: '2',
              title: 'Ask HN: Who wants to be hired? (May 2026)',
              created_at_i: 1777600000,
            },
            {
              objectID: '1',
              title: 'Ask HN: Who is hiring? (April 2026)',
              created_at_i: 1775000000,
            },
          ],
        }
      : {
          nbHits:
            Number(url.searchParams.get('numericFilters')?.split('=')[1]) * 100,
        };
    return Effect.succeed(
      HttpClientResponse.fromWeb(request, Response.json(body))
    );
  })
);

describe('countThreads', () => {
  it('counts the newest threads of each kind into a month-by-month history', async () => {
    const { first, history } = await Effect.gen(function* () {
      const first = yield* countThreads(1);
      yield* countThreads(5);
      return { first, history: yield* loadHistory };
    }).pipe(
      Effect.provide(Layer.merge(algolia, TestDatabase)),
      Effect.runPromise
    );
    expect(first).toEqual({ counted: 2 });
    expect(history).toEqual([
      { month: '2026-04', jobs: 100, seekers: null },
      { month: '2026-05', jobs: 300, seekers: 200 },
    ]);
  });
});
