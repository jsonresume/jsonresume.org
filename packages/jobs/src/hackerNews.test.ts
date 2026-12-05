import { Effect, Layer } from 'effect';
import { HttpClient, HttpClientResponse } from 'effect/http';
import { describe, expect, it } from 'vitest';
import { HackerNews } from './hackerNews';

const answering = (body: unknown) =>
  Layer.succeed(
    HttpClient.HttpClient,
    HttpClient.make((request) =>
      Effect.succeed(HttpClientResponse.fromWeb(request, Response.json(body)))
    )
  );

describe('HackerNews.posts', () => {
  it('skips a deleted comment (no author, no text) instead of failing the thread', async () => {
    const hits = [
      {
        objectID: '1',
        author: 'acme',
        comment_text: 'Acme | Engineer | Remote',
        created_at_i: 1764547200,
      },
      { objectID: '2', created_at_i: 1764547300 },
      {
        objectID: '3',
        author: null,
        comment_text: null,
        created_at_i: 1764547400,
      },
    ];
    const posts = await Effect.gen(function* () {
      const hn = yield* HackerNews;
      return yield* hn.posts({ id: 99, title: 'T', postedAt: new Date(0) });
    }).pipe(
      Effect.provide(HackerNews.layer.pipe(Layer.provide(answering({ hits })))),
      Effect.runPromise
    );
    expect(posts.map((p) => p.id)).toEqual([1]);
  });
});
