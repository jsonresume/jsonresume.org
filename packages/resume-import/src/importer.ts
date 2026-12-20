import {
  IMPORT_MAX_BYTES,
  ImportFailed,
  ImportTooLarge,
  NothingToImport,
  UnsupportedImport,
  type ImportKind,
  type ImportResult,
} from '@repo/api';
import { tracker } from '@repo/posthog';
import { Clock, Context, Effect, Layer, Option } from 'effect';
import { createHash, randomUUID } from 'node:crypto';
import { score } from './confidence';
import { detect, type Source, type Upload } from './detect';
import { tidy } from './extract';
import { ResumeReader } from './reader';
import { FALLBACK, readSource } from './readSource';
import { ImportStore, type LastUpload } from './store';

/**
 * Stored with each import: inputs read at another version are read again.
 * import-2: Word documents keep their line breaks (12-20).
 * import-3: a PDF's text in reading order, columns in turn (12-20).
 */
export const IMPORT_VERSION = 'import-3';

/** A file, or pasted text. */
export type ImportInput =
  | { _tag: 'File'; upload: Upload }
  | { _tag: 'Text'; text: string };

export type ImportError =
  | UnsupportedImport
  | ImportTooLarge
  | NothingToImport
  | ImportFailed;

const sha256 = (data: Uint8Array | string) =>
  createHash('sha256').update(data).digest('hex');

const tooLarge = new ImportTooLarge({ maxBytes: IMPORT_MAX_BYTES });

/** Checks the size, works out what the input is, and hashes it. */
const prepare = (input: ImportInput) =>
  Effect.gen(function* () {
    if (input._tag === 'Text') {
      if (Buffer.byteLength(input.text) > IMPORT_MAX_BYTES)
        return yield* tooLarge;
      const text = tidy(input.text);
      const source: Source = { kind: 'text', text };
      return { source, hash: sha256(text) };
    }
    const { bytes } = input.upload;
    if (bytes.length > IMPORT_MAX_BYTES) return yield* tooLarge;
    if (bytes.length === 0)
      return yield* new NothingToImport({ message: 'That file is empty.' });
    return { source: yield* detect(input.upload), hash: sha256(bytes) };
  });

/**
 * Turns a resume (PDF, scan, photo, Word, LinkedIn export, text) into JSON Resume with
 * how sure it is of each field. Nothing is saved to the account: the person
 * reviews it first. Never keeps the file or its text; app.imports keeps the
 * hash, timings and counts, and the parsed result so the same input is read
 * once.
 */
export class Importer extends Context.Service<
  Importer,
  {
    run(
      input: ImportInput,
      userId?: string | null
    ): Effect.Effect<ImportResult, ImportError>;
    /** The resume this person last uploaded (ImportStore.lastFor), or null. */
    lastUpload(
      userId: string
    ): Effect.Effect<{ resume: LastUpload['resume']; at: string } | null>;
  }
>()('@repo/resume-import/Importer') {
  /** Needs a ResumeReader and an ImportStore; reports to PostHog where it can. */
  static readonly layer = Layer.effect(
    Importer,
    Effect.gen(function* () {
      const reader = yield* ResumeReader;
      const store = yield* ImportStore;
      const track = yield* tracker;

      const read = readSource(reader);

      const run = Effect.fn('Importer.run')(function* (
        input: ImportInput,
        userId?: string | null
      ) {
        const started = yield* Clock.currentTimeMillis;
        const { source, hash } = yield* prepare(input);
        const kind: ImportKind = source.kind;
        // Signed out: one id for this import's two events, and no person
        // made in PostHog for it.
        const distinct = userId ?? `import-${randomUUID()}`;
        const anonymous: Record<string, boolean> = userId
          ? {}
          : { $process_person_profile: false };
        yield* track(distinct, 'import_started', { kind, ...anonymous });
        const version = `${IMPORT_VERSION}:${
          kind === 'linkedin' ? 'rules' : reader.model
        }`;
        const elapsed = Effect.map(
          Clock.currentTimeMillis,
          (now) => now - started
        );
        const finish = (
          fields: number,
          cached: boolean,
          ok: boolean,
          withoutAi = false
        ) =>
          Effect.flatMap(elapsed, (ms) =>
            track(distinct, 'import_finished', {
              kind,
              ms,
              fields_found: fields,
              cached,
              ok,
              without_ai: withoutAi,
              ...anonymous,
            })
          );

        const hit = yield* store.find(hash, version);
        const parsed = Option.isSome(hit)
          ? hit.value
          : yield* Effect.gen(function* () {
              const got = yield* read(source);
              const scored = score(got.resume, got.unsure);
              if (scored.fields === 0)
                return yield* new NothingToImport({
                  message: 'No resume could be found in it.',
                });
              const result = {
                resume: scored.resume,
                confidence: scored.confidence,
                warnings: [...got.warnings, ...scored.warnings],
                ...(got.model === FALLBACK && { withoutAi: true }),
              };
              yield* store.record({
                userId: userId ?? null,
                kind,
                fileHash: hash,
                ms: yield* elapsed,
                fields: scored.fields,
                model: got.model,
                // A rules fallback isn't the model's read: never served as one.
                version:
                  got.model === FALLBACK
                    ? `${IMPORT_VERSION}:${FALLBACK}`
                    : version,
                cached: false,
                result,
              });
              return result;
            }).pipe(Effect.tapError(() => finish(0, false, false)));
        const fields = Object.keys(parsed.confidence).length;
        const ms = yield* elapsed;
        const cached = Option.isSome(hit);
        if (cached) {
          yield* store.record({
            userId: userId ?? null,
            kind,
            fileHash: hash,
            ms,
            fields,
            model: null,
            version,
            cached: true,
            result: null,
          });
        }
        const withoutAi = 'withoutAi' in parsed && parsed.withoutAi === true;
        yield* finish(fields, cached, true, withoutAi);
        return { ...parsed, kind, fields, cached, ms };
      });

      const lastUpload = (userId: string) =>
        Effect.map(store.lastFor(userId), (found) =>
          Option.getOrNull(
            Option.map(found, (u) => ({
              resume: u.resume,
              at: u.at.toISOString(),
            }))
          )
        );

      return Importer.of({ run, lastUpload });
    })
  );
}
