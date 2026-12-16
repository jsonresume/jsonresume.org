import { Effect, Schema } from 'effect';
import type { SqlClient } from 'effect/sql';

const ForFamily = Schema.Array(
  Schema.Struct({
    id: Schema.Number,
    company: Schema.String,
    title: Schema.String,
    posted_at: Schema.Date,
    embedding: Schema.NullOr(Schema.Uint8Array),
  })
);
const Count = Schema.Array(Schema.Struct({ n: Schema.Number }));

/** Repost families in app.jobs (families.ts). Database errors are defects. */
export const familyQueries = (sql: SqlClient.SqlClient) => ({
  /** Parsed jobs since a date, with or without a vector yet. */
  forFamilies: (since: Date) =>
    sql`
      SELECT id::float8 AS id, COALESCE(parsed->>'company', '') AS company,
             COALESCE(parsed->>'title', '') AS title, posted_at, embedding
      FROM app.jobs WHERE parsed IS NOT NULL AND posted_at >= ${since}
    `.pipe(Effect.flatMap(Schema.decodeUnknownEffect(ForFamily)), Effect.orDie),

  /** Parsed jobs since a date never placed in a family. */
  withoutFamily: (since: Date) =>
    sql`
      SELECT count(*)::float8 AS n FROM app.jobs
      WHERE parsed IS NOT NULL AND family_id IS NULL AND posted_at >= ${since}
    `.pipe(
      Effect.flatMap(Schema.decodeUnknownEffect(Count)),
      Effect.map((rows) => rows[0]?.n ?? 0),
      Effect.orDie
    ),

  saveFamilies: (
    families: ReadonlyArray<{ id: number; familyId: number; months: number }>
  ) =>
    families.length === 0
      ? Effect.void
      : sql`
          UPDATE app.jobs j SET family_id = f.family_id, family_months = f.months
          FROM jsonb_to_recordset(${JSON.stringify(
            families.map((f) => ({
              id: f.id,
              family_id: f.familyId,
              months: f.months,
            }))
          )}::jsonb) AS f(id bigint, family_id bigint, months smallint)
          WHERE j.id = f.id
        `.pipe(Effect.asVoid, Effect.orDie),
});
