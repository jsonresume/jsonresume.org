import { Effect, Schema } from 'effect';
import { HttpClient, HttpClientResponse } from 'effect/http';
import { SqlClient } from 'effect/sql';
import { seekerFacts } from './parse';

const ALGOLIA = 'https://hn.algolia.com/api/v1';
const isSeekerThread = (title: string) =>
  /^Ask HN: Who wants to be hired\?/i.test(title);

const Stories = Schema.Struct({
  hits: Schema.Array(
    Schema.Struct({
      objectID: Schema.String,
      title: Schema.String,
      created_at_i: Schema.Number,
    })
  ),
});
const Comments = Schema.Struct({
  nbPages: Schema.Number,
  hits: Schema.Array(
    Schema.Struct({
      objectID: Schema.String,
      // Absent on a deleted comment.
      comment_text: Schema.optionalKey(Schema.NullOr(Schema.String)),
      created_at_i: Schema.Number,
    })
  ),
});

/**
 * Imports the newest `count` "Who wants to be hired?" threads: each
 * top-level post's template facts (parse.ts), replacing what was there.
 * Posts without the template are skipped. Free and fast: no model reads
 * them, so `count` can reach back to the series' start (July 2014).
 */
export const importSeekers = Effect.fn('Seekers.import')(function* (
  count: number
) {
  const client = (yield* HttpClient.HttpClient).pipe(
    HttpClient.filterStatusOk,
    HttpClient.retryTransient({ times: 3 })
  );
  const sql = yield* SqlClient.SqlClient;
  const get = <S extends Schema.Constraint>(
    schema: S,
    path: string,
    params: Record<string, string>
  ) =>
    client
      .get(`${ALGOLIA}/${path}?${new URLSearchParams(params)}`)
      .pipe(Effect.flatMap(HttpClientResponse.schemaBodyJson(schema)));

  const { hits } = yield* get(Stories, 'search_by_date', {
    tags: 'story,author_whoishiring',
    hitsPerPage: '1000',
  });
  const threads = hits.filter((h) => isSeekerThread(h.title)).slice(0, count);
  let imported = 0;
  for (const thread of threads) {
    const id = Number(thread.objectID);
    for (let page = 0; ; page++) {
      const batch = yield* get(Comments, 'search', {
        tags: `comment,story_${id}`,
        numericFilters: `parent_id=${id}`,
        hitsPerPage: '1000',
        page: String(page),
      });
      for (const hit of batch.hits) {
        const facts = hit.comment_text
          ? seekerFacts(hit.comment_text)
          : undefined;
        if (!facts) continue;
        yield* sql`
          INSERT INTO app.seeker_posts
            (id, thread_id, posted_at, country, remote, relocate, skills)
          VALUES (${Number(hit.objectID)}, ${id},
                  ${new Date(hit.created_at_i * 1000)}, ${facts.country},
                  ${facts.remote}, ${facts.relocate},
                  ${JSON.stringify(facts.skills)}::jsonb)
          ON CONFLICT (id) DO UPDATE SET
            country = EXCLUDED.country, remote = EXCLUDED.remote,
            relocate = EXCLUDED.relocate, skills = EXCLUDED.skills`;
        imported += 1;
      }
      if (page + 1 >= batch.nbPages) break;
    }
    yield* Effect.logInfo(`${thread.title}: seekers imported`);
  }
  return { threads: threads.length, imported };
});
