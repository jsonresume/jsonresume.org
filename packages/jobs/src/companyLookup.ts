import { CompanyNotFound } from '@repo/api';
import { Effect, Schema } from 'effect';
import { SqlClient } from 'effect/sql';
import { rows, toRow, WithHtml } from './boardRows';
import { toCompanyDocument } from './companyDocument';
import { companyKey } from './families';
import { companyOf, companySlug, toSummary } from './summary';

/** Past roles shown for a company with none open: the newest of each. */
export const PAST_ROLES = 12;

const Name = Schema.Struct({ id: Schema.Number, company: Schema.String });

/**
 * A company and its open jobs, matched by name however it is written. With
 * none open, its past posts instead (newest per family, still listed by
 * their authors), so its page outlives its last job rather than turning
 * into a 404.
 */
export const companyLookup = (
  sql: SqlClient.SqlClient,
  open: ReturnType<SqlClient.SqlClient['literal']>
) => {
  const matches = (key: string) => (r: typeof WithHtml.Type) =>
    toRow(r)
      .filter((row) => companyKey(companySlug(companyOf(row.posting))) === key)
      .map((row) => ({ row, html: r.html }));

  const openPosts = (key: string) =>
    sql`
      SELECT j.id::float8 AS id, j.parsed, j.posted_at, j.family_months::float8 AS family_months, j.html
      FROM app.jobs j WHERE ${open} ORDER BY j.posted_at DESC
    `.pipe(
      Effect.flatMap(rows(WithHtml)),
      Effect.map((found) => found.flatMap(matches(key)))
    );

  // Names first (small), then the matching posts in full.
  const pastPosts = (key: string) =>
    Effect.gen(function* () {
      const names = yield* sql`
        SELECT j.id::float8 AS id, coalesce(j.parsed->>'company', '') AS company
        FROM app.jobs j WHERE j.parsed IS NOT NULL AND j.removed_at IS NULL
      `.pipe(Effect.flatMap(rows(Name)));
      const ids = names
        .filter((n) => companyKey(companySlug(n.company)) === key)
        .map((n) => n.id);
      if (ids.length === 0) return [];
      const found = yield* sql`
        SELECT DISTINCT ON (coalesce(j.family_id, j.id))
               j.id::float8 AS id, j.parsed, j.posted_at,
               j.family_months::float8 AS family_months, j.html
        FROM app.jobs j WHERE j.id IN ${sql.in(ids)}
        ORDER BY coalesce(j.family_id, j.id), j.posted_at DESC
      `.pipe(Effect.flatMap(rows(WithHtml)));
      return found
        .flatMap(matches(key))
        .sort((a, b) => b.row.postedAt.getTime() - a.row.postedAt.getTime())
        .slice(0, PAST_ROLES);
    });

  return (slug: string) =>
    Effect.gen(function* () {
      const key = companyKey(slug);
      if (!key) return yield* new CompanyNotFound();
      const current = yield* openPosts(key).pipe(Effect.orDie);
      const posts =
        current.length > 0 ? current : yield* pastPosts(key).pipe(Effect.orDie);
      const [first] = posts;
      if (!first) return yield* new CompanyNotFound();
      const canonicalSlug = companySlug(companyOf(first.row.posting));
      const summaries = posts.map(({ row }) => toSummary(row));
      return {
        slug: canonicalSlug,
        company: toCompanyDocument(
          posts,
          `https://jsonresume.org/api/companies/${canonicalSlug}/document`
        ),
        jobs: current.length > 0 ? summaries : [],
        ...(current.length > 0 ? {} : { past: summaries }),
      };
    });
};
