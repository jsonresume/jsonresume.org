import { TestDatabase } from '@repo/database/testing';
import { Effect, Layer } from 'effect';
import { HttpClient, HttpClientResponse } from 'effect/http';
import { describe, expect, it } from 'vitest';
import { keywordSkills } from './keywords';
import { importMentions, loadMentionYears } from './mentions';

describe('keywordSkills', () => {
  it('finds skills by name, once each', () => {
    expect(
      keywordSkills(
        '<p>Stack: Python, Postgres, React/TypeScript, Go and C++ on AWS (k8s).</p>'
      )
    ).toEqual([
      'python',
      'typescript',
      'go',
      'cpp',
      'react',
      'postgresql',
      'amazon web services',
      'kubernetes',
    ]);
  });

  it('reads "Go", "Rust" and "React" as names, not words', () => {
    expect(keywordSkills('We go to great lengths; rust never sleeps.')).toEqual(
      []
    );
    expect(keywordSkills('Go-to-market lead. Go ahead and apply')).toEqual([]);
    expect(keywordSkills('Go and Rust are core to our stack')).toEqual([
      'go',
      'rust',
    ]);
    expect(keywordSkills('We use GoLang and golang')).toEqual(['go']);
    expect(keywordSkills('We react quickly; React Native apps')).toEqual([
      'react native',
    ]);
  });

  it('reads Backbone.js, not a backbone', () => {
    expect(
      keywordSkills('The backbone of our platform; a network backbone.')
    ).toEqual([]);
    expect(keywordSkills('Backbone, backbone.js')).toEqual(['backbone']);
  });

  it('keeps Next.js and Node.js out of JavaScript, and Java out of it too', () => {
    expect(keywordSkills('Next.js and Node.js')).toEqual(['node.js', 'nextjs']);
    expect(keywordSkills('JavaScript, JS, Java')).toEqual([
      'javascript',
      'java',
    ]);
  });

  it('reads text, not tags, links or entities', () => {
    expect(
      keywordSkills(
        '<a href="https://python.org/rust">https://python.org</a> C&#x2B;&#x2B; &amp; Ruby&#x2F;Rails'
      )
    ).toEqual(['cpp', 'ruby', 'ruby on rails']);
  });
});

/** Algolia: two hiring threads and a seekers one; two posts a thread. */
const algolia = Layer.succeed(
  HttpClient.HttpClient,
  HttpClient.make((request) => {
    const url = new URL(request.url);
    const thread = url.searchParams.get('numericFilters')?.split('=')[1];
    const body = url.pathname.endsWith('search_by_date')
      ? {
          hits: [
            {
              objectID: '3',
              title: 'Ask HN: Who is hiring? (May 2012)',
              created_at_i: 1335800000,
            },
            {
              objectID: '2',
              title: 'Ask HN: Who wants to be hired? (May 2012)',
              created_at_i: 1335800000,
            },
            {
              objectID: '1',
              title: 'Ask HN: Who is hiring? (April 2011)',
              created_at_i: 1301600000,
            },
          ],
        }
      : {
          nbPages: 1,
          hits: [
            { objectID: `${thread}1`, comment_text: '<p>Python and Rails</p>' },
            { objectID: `${thread}2`, comment_text: '<p>Python</p>' },
            { objectID: `${thread}3`, comment_text: null },
          ],
        };
    return Effect.succeed(
      HttpClientResponse.fromWeb(request, Response.json(body))
    );
  })
);

describe('importMentions', () => {
  it('keeps the skills each post names, and counts them by year', async () => {
    const { done, years } = await Effect.gen(function* () {
      yield* importMentions(1);
      const done = yield* importMentions(5);
      return { done, years: yield* loadMentionYears };
    }).pipe(
      Effect.provide(Layer.merge(algolia, TestDatabase)),
      Effect.runPromise
    );
    // Seeker threads and deleted posts are skipped; re-imports replace.
    expect(done).toEqual({ threads: 2, imported: 4 });
    expect(
      years.map((y) => ({ ...y, skills: Object.fromEntries(y.skills) }))
    ).toEqual([
      { year: '2011', posts: 2, skills: { python: 2, 'ruby on rails': 1 } },
      { year: '2012', posts: 2, skills: { python: 2, 'ruby on rails': 1 } },
    ]);
  });
});
