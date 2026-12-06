import { Effect } from 'effect';
import { SqlClient } from 'effect/sql';

/** Hiring trends (@repo/hiring-trends). */
export const trendMigrations: Record<
  string,
  Effect.Effect<void, unknown, SqlClient.SqlClient>
> = {
  // "Ask HN: Who wants to be hired?" posts, as the facts their template
  // lines state: no text, names, emails or links are kept.
  '32_seeker_posts': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      CREATE TABLE app.seeker_posts (
        id bigint PRIMARY KEY,
        thread_id bigint NOT NULL,
        posted_at timestamptz NOT NULL,
        country text,
        remote text NOT NULL CHECK (remote IN ('yes', 'no', 'unspecified')),
        relocate text NOT NULL CHECK (relocate IN ('yes', 'no', 'unspecified')),
        skills jsonb NOT NULL DEFAULT '[]',
        imported_at timestamptz NOT NULL DEFAULT now()
      )
    `;
    yield* sql`CREATE INDEX seeker_posts_thread ON app.seeker_posts (thread_id)`;
  }),

  // Every whoishiring thread and how many top-level posts it has, back to
  // April 2011: the long-run chart, without reading any post.
  '33_hn_threads': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      CREATE TABLE app.hn_threads (
        id bigint PRIMARY KEY,
        kind text NOT NULL CHECK (kind IN ('hiring', 'seekers')),
        month text NOT NULL,
        posts integer NOT NULL,
        counted_at timestamptz NOT NULL DEFAULT now()
      )
    `;
  }),

  // "Ask HN: Who is hiring?" posts back to April 2011, as the skills their
  // text names (keyword-matched, @repo/hiring-trends keywords.ts): no text,
  // names, emails or links are kept.
  '34_hiring_mentions': Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    yield* sql`
      CREATE TABLE app.hiring_mentions (
        id bigint PRIMARY KEY,
        thread_id bigint NOT NULL,
        month text NOT NULL,
        skills jsonb NOT NULL DEFAULT '[]',
        imported_at timestamptz NOT NULL DEFAULT now()
      )
    `;
    yield* sql`CREATE INDEX hiring_mentions_month ON app.hiring_mentions (month)`;
  }),
};
