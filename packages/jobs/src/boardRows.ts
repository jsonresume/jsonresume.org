import { Sector } from '@repo/api';
import { Option, Schema } from 'effect';
import { decodePosting } from './posting';
import type { JobRow } from './summary';

/** The rows the board's queries read, and how a row becomes a JobRow. */
export const Row = Schema.Struct({
  id: Schema.Number,
  parsed: Schema.Unknown,
  posted_at: Schema.Date,
  family_months: Schema.Number,
  /** The company's sectors, when its facts have been read (board only). */
  sectors: Schema.optional(Schema.NullOr(Schema.Array(Schema.String))),
});
const isSector = Schema.is(Sector);
export const Full = Schema.Struct({
  ...Row.fields,
  html: Schema.String,
  author: Schema.String,
  closed: Schema.Boolean,
});
export const WithHtml = Schema.Struct({ ...Row.fields, html: Schema.String });
export const Thread = Schema.Struct({ id: Schema.Number, first: Schema.Date });
export const Run = Schema.Struct({
  started_at: Schema.Date,
  finished_at: Schema.NullOr(Schema.Date),
  ok: Schema.NullOr(Schema.Boolean),
  stats: Schema.Record(Schema.String, Schema.Number),
  error: Schema.NullOr(Schema.String),
});
export const Counts = Schema.Struct({
  open: Schema.Number,
  pending: Schema.Number,
  last_success: Schema.NullOr(Schema.Date),
});
export const rows = <S extends Schema.Constraint>(schema: S) =>
  Schema.decodeUnknownEffect(Schema.Array(schema));

export const toRow = (r: typeof Row.Type): JobRow[] =>
  Option.match(decodePosting(r.parsed), {
    onNone: () => [],
    onSome: (posting) => [
      {
        id: r.id,
        posting,
        postedAt: r.posted_at,
        months: r.family_months,
        ...(r.sectors ? { sectors: r.sectors.filter(isSector) } : {}),
      },
    ],
  });

export const monthTitle = (d: Date) =>
  `Ask HN: Who is hiring? (${d.toLocaleString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })})`;
