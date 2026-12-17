import { CompanyStage, Sector } from '@repo/api';
import { Effect, Schema } from 'effect';
import { SqlClient } from 'effect/sql';
import { spellingCounter } from './names';
import { skillParts } from './skillParts';
import type { TrendPost } from './post';

/** The parsed fields trends read; anything else in `parsed` is ignored. */
const Parsed = Schema.Struct({
  company: Schema.optional(Schema.NullOr(Schema.String)),
  remote: Schema.optional(Schema.NullOr(Schema.String)),
  seniority: Schema.optional(Schema.NullOr(Schema.String)),
  salaryMin: Schema.optional(Schema.NullOr(Schema.Number)),
  salaryMax: Schema.optional(Schema.NullOr(Schema.Number)),
  visa: Schema.optional(Schema.NullOr(Schema.String)),
  countryCode: Schema.optional(Schema.NullOr(Schema.String)),
  remoteRegions: Schema.optional(Schema.NullOr(Schema.Array(Schema.String))),
  skills: Schema.optional(
    Schema.Array(Schema.Struct({ name: Schema.optional(Schema.String) }))
  ),
});
const decodeParsed = Schema.decodeUnknownOption(Parsed);

const Row = Schema.Struct({
  id: Schema.Number,
  month: Schema.String,
  day: Schema.Number,
  parsed: Schema.Unknown,
  sectors: Schema.NullOr(Schema.Array(Schema.String)),
  stage: Schema.NullOr(Schema.String),
  removed: Schema.optional(Schema.Boolean),
});
const isSector = Schema.is(Sector);
const isStage = Schema.is(CompanyStage);
const decodeRows = Schema.decodeUnknownEffect(Schema.Array(Row));

/**
 * Parses made since the current prompt took over (the move from the old
 * registry, 2026-10-24). Older ones came from several prompt versions:
 * skills per post swung 3.5 to 9 by month, so they aren't compared.
 */
export const CURRENT_PARSER = new Date('2026-10-25T00:00:00Z');

/** Stated pay outside this is a typo or not annual USD: left out. */
const plausible = (n: number | null | undefined) =>
  n !== null && n !== undefined && n >= 10_000 && n <= 2_000_000 ? n : null;

const toPost = (
  row: typeof Row.Type,
  spellings: ReturnType<typeof spellingCounter>
): TrendPost | undefined => {
  const parsed = decodeParsed(row.parsed);
  if (parsed._tag === 'None') return undefined;
  const p = parsed.value;
  const skills = new Set<string>();
  for (const { name } of p.skills ?? []) {
    if (!name) continue;
    for (const part of skillParts(name)) {
      skills.add(part.key);
      spellings.add(part.key, part.name);
    }
  }
  skills.delete('');
  return {
    id: row.id,
    month: row.month,
    day: row.day,
    company: p.company?.trim() ?? '',
    remote: p.remote ?? 'unspecified',
    seniority: p.seniority ?? 'unspecified',
    salaryMin: plausible(p.salaryMin),
    salaryMax: plausible(p.salaryMax),
    visa: p.visa ?? 'unspecified',
    countryCode: p.countryCode ?? null,
    ...(p.remoteRegions?.length ? { remoteRegions: p.remoteRegions } : {}),
    skills: [...skills],
    ...(row.sectors ? { sectors: row.sectors.filter(isSector) } : {}),
    ...(isStage(row.stage) ? { stage: row.stage } : {}),
    ...(row.removed ? { removed: true } : {}),
  };
};

/**
 * Every parsed job post with its thread's month and day, and how long the
 * newest thread with a post here has been open. A thread's month and start are those of its
 * first post (whoishiring opens it on the 1st).
 *
 * Posts read by rules while the model refuses work are left out until the
 * model reads them: rules find under half a post's skills, so a month of
 * them would show every skill falling by half.
 */
export const loadPosts = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql`
    WITH t AS (
      SELECT thread_id, min(posted_at) AS opened FROM app.jobs GROUP BY thread_id
    )
    SELECT j.id::int AS id,
           to_char(t.opened AT TIME ZONE 'UTC', 'YYYY-MM') AS month,
           floor(extract(epoch FROM j.posted_at - t.opened) / 86400)::int AS day,
           j.parsed, f.facts->'sectors' AS sectors,
           f.facts->>'stage' AS stage,
           j.removed_at IS NOT NULL AS removed
    FROM app.jobs j JOIN t USING (thread_id)
    LEFT JOIN app.job_facts f ON f.job_id = j.id
    WHERE j.parsed IS NOT NULL AND j.parsed_at >= ${CURRENT_PARSER}
      AND j.parsed_by IS DISTINCT FROM 'rules'`;
  // The newest thread counted here, not the newest imported: a January
  // thread read only by rules would otherwise mark December "day 3".
  const [newest] = yield* sql<{ age: number }>`
    SELECT floor(extract(epoch FROM now() - max(opened)) / 86400)::int AS age
    FROM (
      SELECT min(posted_at) AS opened FROM app.jobs GROUP BY thread_id
      HAVING bool_or(parsed IS NOT NULL AND parsed_at >= ${CURRENT_PARSER}
        AND parsed_by IS DISTINCT FROM 'rules')
    ) t`;
  const spellings = spellingCounter();
  const posts = (yield* decodeRows(rows)).flatMap(
    (r) => toPost(r, spellings) ?? []
  );
  return {
    posts,
    asOfDay: Number(newest?.age ?? 0),
    names: spellings.names(),
  };
}).pipe(Effect.orDie);

const SeekerRow = Schema.Struct({
  month: Schema.String,
  day: Schema.Number,
  skills: Schema.Array(Schema.String),
  remote: Schema.String,
  relocate: Schema.String,
  country: Schema.NullOr(Schema.String),
});
const decodeSeekers = Schema.decodeUnknownEffect(Schema.Array(SeekerRow));

/** Every imported "Who wants to be hired?" post, by its thread's month. */
export const loadSeekers = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql`
    WITH t AS (
      SELECT thread_id, min(posted_at) AS opened
      FROM app.seeker_posts GROUP BY thread_id
    )
    SELECT to_char(t.opened AT TIME ZONE 'UTC', 'YYYY-MM') AS month,
           floor(extract(epoch FROM s.posted_at - t.opened) / 86400)::int AS day,
           s.skills, s.remote, s.relocate, s.country
    FROM app.seeker_posts s JOIN t USING (thread_id)`;
  return yield* decodeSeekers(rows);
}).pipe(Effect.orDie);
