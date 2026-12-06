import { Effect, Schema } from 'effect';
import { HttpClient, HttpClientResponse } from 'effect/http';
import { SqlClient } from 'effect/sql';
import { threadKind, threadMonth } from './history';
import { keywordSkills } from './keywords';

const ALGOLIA = 'https://hn.algolia.com/api/v1';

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
    })
  ),
});

/**
 * Imports the newest `count` "Who is hiring?" threads as the skills each
 * top-level post names (keywords.ts), replacing what was there; the text
 * isn't kept. Free and fast: no model reads them, so `count` can reach
 * back to the series' start (April 2011).
 */
export const importMentions = Effect.fn('HiringTrends.importMentions')(
  function* (count: number) {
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
    const threads = hits
      .filter((h) => threadKind(h.title) === 'hiring')
      .slice(0, count);
    let imported = 0;
    for (const thread of threads) {
      const id = Number(thread.objectID);
      const month = threadMonth(
        thread.title,
        new Date(thread.created_at_i * 1000)
      );
      for (let page = 0; ; page++) {
        const batch = yield* get(Comments, 'search', {
          tags: `comment,story_${id}`,
          numericFilters: `parent_id=${id}`,
          hitsPerPage: '1000',
          page: String(page),
        });
        for (const hit of batch.hits) {
          if (!hit.comment_text) continue;
          const skills = keywordSkills(hit.comment_text);
          yield* sql`
            INSERT INTO app.hiring_mentions (id, thread_id, month, skills)
            VALUES (${Number(hit.objectID)}, ${id}, ${month},
                    ${JSON.stringify(skills)}::jsonb)
            ON CONFLICT (id) DO UPDATE SET
              month = EXCLUDED.month, skills = EXCLUDED.skills,
              imported_at = now()`;
          imported += 1;
        }
        if (page + 1 >= batch.nbPages) break;
      }
      yield* Effect.logInfo(`${thread.title}: mentions imported`);
    }
    return { threads: threads.length, imported };
  }
);

/** A year of "Who is hiring?" posts: how many, and how many name each skill. */
export interface MentionYear {
  year: string;
  posts: number;
  skills: ReadonlyMap<string, number>;
}

/** Posts and skill mentions by year, oldest first, counted in the database. */
export const loadMentionYears = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const totals = yield* sql<{ year: string; posts: number }>`
    SELECT left(month, 4) AS year, count(*)::int AS posts
    FROM app.hiring_mentions GROUP BY 1 ORDER BY 1`;
  const counts = yield* sql<{ year: string; skill: string; posts: number }>`
    SELECT left(month, 4) AS year, skill, count(*)::int AS posts
    FROM app.hiring_mentions, jsonb_array_elements_text(skills) AS skill
    GROUP BY 1, 2`;
  const years = new Map<string, Map<string, number>>();
  for (const c of counts) {
    const skills = years.get(c.year) ?? new Map<string, number>();
    skills.set(c.skill, Number(c.posts));
    years.set(c.year, skills);
  }
  return totals.map(
    (t): MentionYear => ({
      year: t.year,
      posts: Number(t.posts),
      skills: years.get(t.year) ?? new Map(),
    })
  );
}).pipe(Effect.orDie);
