import type { NothingToImport } from '@repo/api';
import { Effect } from 'effect';

/** The model name kept with a read done by rules because the model failed. */
export const FALLBACK = 'rules-fallback';
const FALLBACK_NOTE =
  'Read without AI (the reader was unavailable): check every field.';
import type { Unsure } from './confidence';
import type { Source } from './detect';
import { modelText } from './extract';
import { fromLinkedIn } from './linkedin';
import { fromText } from './rules';
import type { ResumeReader } from './reader';

/**
 * A source read into JSON Resume: a LinkedIn export by its CSVs, text by the
 * model, and a photo or a PDF with no text in it (a scan) by the model
 * looking at the file itself.
 */
export const readSource =
  (reader: ResumeReader['Service']) => (source: Source) =>
    Effect.gen(function* () {
      if (source.kind === 'linkedin') {
        const { resume, unsure } = fromLinkedIn(source.files);
        return { resume, unsure, warnings: [], model: null };
      }
      let warnings: ReadonlyArray<string> = [];
      let reply;
      if (source.kind === 'image') {
        reply = yield* reader.readFile(source);
      } else {
        const scan = source.kind === 'pdf' ? source.bytes : undefined;
        const extracted = yield* modelText(source).pipe(
          Effect.catchTag(
            'NothingToImport',
            (empty): Effect.Effect<undefined, NothingToImport> =>
              scan ? Effect.succeed(undefined) : Effect.fail(empty)
          )
        );
        if (extracted) {
          warnings = extracted.warnings;
          const text = extracted.text;
          const read = yield* Effect.result(reader.read(text));
          // Out of credit or over its limit: rules beat an error.
          if (read._tag === 'Failure') {
            const { resume, unsure } = fromText(text);
            if (Object.keys(resume).length === 0)
              return yield* Effect.fail(read.failure);
            return {
              resume,
              unsure,
              warnings: [...warnings, FALLBACK_NOTE],
              model: FALLBACK,
            };
          }
          reply = read.success;
        } else {
          reply = yield* reader.readFile({
            mediaType: 'application/pdf',
            bytes: scan ?? new Uint8Array(),
          });
        }
      }
      const unsure: ReadonlyArray<Unsure> = reply.unsure;
      return { resume: reply.resume, unsure, warnings, model: reader.model };
    });
