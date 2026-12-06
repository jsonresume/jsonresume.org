import { Effect } from 'effect';
import { SqlClient } from 'effect/sql';

const url = (id: string) => `https://news.ycombinator.com/item?id=${id}`;

/** The newest "Who wants to be hired?" thread imported, if any. */
export const newestSeekersThread = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const [t] = yield* sql<{ id: string; month: string }>`
    SELECT id::text AS id, month FROM app.hn_threads
    WHERE kind = 'seekers' ORDER BY month DESC LIMIT 1`;
  return t ? { month: t.month, url: url(t.id) } : null;
}).pipe(Effect.orDie);

/** A month's "Who is hiring?" and "Who wants to be hired?" threads. */
export const monthThreads = (month: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const rows = yield* sql<{ id: string; kind: string }>`
      SELECT id::text AS id, kind FROM app.hn_threads WHERE month = ${month}`;
    const of = (kind: string) => {
      const row = rows.find((r) => r.kind === kind);
      return row ? url(row.id) : null;
    };
    return { hiringThread: of('hiring'), seekersThread: of('seekers') };
  }).pipe(Effect.orDie);
