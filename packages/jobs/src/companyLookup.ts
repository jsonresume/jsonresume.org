import { CompanyNotFound } from '@repo/api';
import { Effect, Schema } from 'effect';
import { SqlClient } from 'effect/sql';
import { rows, toRow, WithHtml } from './boardRows';
import { toCompanyDocument } from './companyDocument';
import { companyKey } from './families';
import { companyOf, companySlug, toSummary } from './summary';

/** Past roles shown for a company with none open: the newest of each. */
export const PAST_ROLES = 12;

const Name = Schema.Struct({
  id: Schema.Number,
  company: Schema.String,
  month: Schema.NullOr(Schema.String),
});

/**
 * A company and its open jobs, matched by name however it is written. With
 * none open, its past posts instead (newest per family, still listed by
 * their authors), so its page outlives its last job rather than turning
 * into a 404.
 */
export const companyLookup = (
  sql: SqlClient.SqlClient,
  open: ReturnType<SqlClient.SqlClient['literal']>
) =>
  Effect.gen(function* () {
    const matches = (key: string) => (r: typeof WithHtml.Type) =>
      toRow(r)
        .filter(
          (row) => companyKey(companySlug(companyOf(row.posting))) === key
        )
        .map((row) => ({ row, html: r.html }));

    const openPosts = (key: string) =>
      sql`
      SELECT j.id::float8 AS id, j.parsed, j.posted_at, j.family_months::float8 AS family_months, j.html
      FROM app.jobs j WHERE ${open} ORDER BY j.posted_at DESC
    `.pipe(
        Effect.flatMap(rows(WithHtml)),
        Effect.map((found) => found.flatMap(matches(key)))
      );

    /**
     * Every post still listed, by company key, with its thread's month: about
     * 80ms to read, so read at most every 10 minutes for every company page.
     */
    const byCompany = yield* Effect.cachedWithTTL(
      sql`
      SELECT j.id::float8 AS id, coalesce(j.parsed->>'company', '') AS company,
             t.month
      FROM app.jobs j LEFT JOIN app.hn_threads t ON t.id = j.thread_id
      WHERE j.parsed IS NOT NULL AND j.removed_at IS NULL
    `.pipe(
        Effect.flatMap(rows(Name)),
        Effect.map((names) => {
          const index = new Map<string, Array<typeof Name.Type>>();
          for (const n of names) {
            const key = companyKey(companySlug(n.company));
            if (!key) continue;
            const list = index.get(key) ?? [];
            list.push(n);
            index.set(key, list);
          }
          return index;
        })
      ),
      '10 minutes'
    );
    const listed = (key: string) =>
      Effect.map(byCompany, (index) => index.get(key) ?? []);

    // Names first (small), then the matching posts in full.
    const pastPosts = (key: string, ids: ReadonlyArray<number>) =>
      Effect.gen(function* () {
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

    /**
     * Whether a company has a page: a post still listed by its author. A
     * company whose every post was removed has none (31 of the 38 company
     * pages that answered 404 in the 7 days to 2026-12-17, linked from the
     * removed posts' own pages).
     */
    const hasPage = (slug: string) => {
      const key = companyKey(slug);
      return key
        ? Effect.map(listed(key).pipe(Effect.orDie), (own) => own.length > 0)
        : Effect.succeed(false);
    };

    const lookup = (slug: string) =>
      Effect.gen(function* () {
        const key = companyKey(slug);
        if (!key) return yield* new CompanyNotFound();
        const current = yield* openPosts(key).pipe(Effect.orDie);
        const own = yield* listed(key).pipe(Effect.orDie);
        const posts =
          current.length > 0
            ? current
            : yield* pastPosts(
                key,
                own.map((n) => n.id)
              ).pipe(Effect.orDie);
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
          // The "Who is hiring?" months it posted in, newest first.
          months: [
            ...new Set(own.flatMap((n) => (n.month ? [n.month] : []))),
          ].sort((a, b) => b.localeCompare(a, 'en')),
          ...(current.length > 0 ? {} : { past: summaries }),
        };
      });

    return { lookup, hasPage };
  });
