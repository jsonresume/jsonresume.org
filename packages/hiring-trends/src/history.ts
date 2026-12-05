import { Effect, Schema } from 'effect';
import { HttpClient, HttpClientResponse } from 'effect/http';
import { SqlClient } from 'effect/sql';

const ALGOLIA = 'https://hn.algolia.com/api/v1';
const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];

export type ThreadKind = 'hiring' | 'seekers';

/** Which series a whoishiring story is, if either. */
export const threadKind = (title: string): ThreadKind | undefined =>
  /^Ask HN: Who is hiring\?/i.test(title)
    ? 'hiring'
    : /^Ask HN: Who wants to be hired\?/i.test(title)
    ? 'seekers'
    : undefined;

/** "(November 2026)" in the title, else the month it was posted. */
export const threadMonth = (title: string, postedAt: Date) => {
  const m = /\((\w+) (\d{4})\)/.exec(title);
  const index = m ? MONTHS.indexOf((m[1] ?? '').toLowerCase()) : -1;
  if (m && index >= 0) return `${m[2]}-${String(index + 1).padStart(2, '0')}`;
  return postedAt.toISOString().slice(0, 7);
};

const Stories = Schema.Struct({
  hits: Schema.Array(
    Schema.Struct({
      objectID: Schema.String,
      title: Schema.String,
      created_at_i: Schema.Number,
    })
  ),
});
const Count = Schema.Struct({ nbHits: Schema.Number });

/**
 * Counts the top-level posts of the newest `count` threads of each kind
 * (every one, back to April 2011, with a large `count`): one request per
 * thread, no post read. Comments deleted since aren't counted.
 */
export const countThreads = Effect.fn('HiringTrends.countThreads')(function* (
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
  const seen: Record<ThreadKind, number> = { hiring: 0, seekers: 0 };
  let counted = 0;
  for (const story of hits) {
    const kind = threadKind(story.title);
    if (!kind || seen[kind] >= count) continue;
    seen[kind] += 1;
    const id = Number(story.objectID);
    const { nbHits } = yield* get(Count, 'search', {
      tags: `comment,story_${id}`,
      numericFilters: `parent_id=${id}`,
      hitsPerPage: '0',
    });
    const month = threadMonth(story.title, new Date(story.created_at_i * 1000));
    yield* sql`
      INSERT INTO app.hn_threads (id, kind, month, posts)
      VALUES (${id}, ${kind}, ${month}, ${nbHits})
      ON CONFLICT (id) DO UPDATE SET
        posts = EXCLUDED.posts, month = EXCLUDED.month, counted_at = now()`;
    counted += 1;
  }
  return { counted };
});

/** Posts per month for each series, oldest first (one thread per month). */
export const loadHistory = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql<{ month: string; kind: string; posts: number }>`
    SELECT month, kind, max(posts)::int AS posts
    FROM app.hn_threads GROUP BY month, kind ORDER BY month`;
  const months = new Map<
    string,
    { jobs: number | null; seekers: number | null }
  >();
  for (const row of rows) {
    const entry = months.get(row.month) ?? { jobs: null, seekers: null };
    if (row.kind === 'hiring') entry.jobs = Number(row.posts);
    else entry.seekers = Number(row.posts);
    months.set(row.month, entry);
  }
  return [...months].map(([month, v]) => ({ month, ...v }));
}).pipe(Effect.orDie);
