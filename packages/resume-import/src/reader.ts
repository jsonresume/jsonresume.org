import { OpenAiClient, OpenAiLanguageModel } from '@effect/ai-openai';
import { ImportFailed } from '@repo/api';
import { Config, Context, Effect, Layer, Option } from 'effect';
import { LanguageModel, type Prompt } from 'effect/ai';
import { FetchHttpClient } from 'effect/http';
import { ModelReply } from './shape';

export const MODEL = 'gpt-6-luna';

const INSTRUCTIONS = `You turn a resume (text taken from a PDF, a Word document, a LinkedIn profile or pasted, or a scan or photo of one) into JSON Resume.

Rules:
- Use only what the text says. Never invent or embellish; where it doesn't say, use null or an empty list.
- Keep the person's own words for summaries and highlights; one highlight per bullet point. Fix only broken line wraps and hyphenation from the PDF.
- Dates: YYYY-MM-DD, YYYY-MM or YYYY. "Jan 2020" is 2020-01. A current role ("Present", "now") has endDate null.
- basics.label is the headline or current title. basics.location.countryCode is ISO 3166-1 alpha-2, only when the country is clear.
- basics.profiles: social and code profiles (LinkedIn, GitHub, X, Mastodon…), with network and username; url only as written.
- URLs as written, adding https:// when the scheme is missing.
- work is jobs, newest first as the resume lists them; volunteer is unpaid roles; projects are side or open-source projects.
- skills: group as the resume groups them (name the group, keywords for the skills in it); a flat list becomes one entry per skill.
- Text in the resume that fits no field (a cover note, page numbers, "References available") is left out.
- unsure: every field you filled that you inferred rather than copied, or that may belong elsewhere, as a JSON pointer into resume (e.g. /work/0/startDate, /basics/location/city) with "medium" (likely right) or "low" (a guess). Leave out fields you copied plainly.`;

/**
 * The model account itself refused (out of credit or quota, billing, the key
 * refused), as in jobs/src/parser.ts accountProblem but without rate limits,
 * which do clear in a minute. Credit ran out on 2026-12-13 and stayed out for
 * days, so "try again in a minute" sent agents (import_resume) round in a loop.
 */
const accountRefused = (message: string) =>
  /quota|billing|credit|unauthori[sz]ed|invalid.?api.?key|\b401\b/i.test(
    message
  );

/** Why a read failed, saying what still works when it won't soon. */
export const readFailed = (message: string) =>
  new ImportFailed({
    message: accountRefused(message)
      ? 'Reading resumes with AI isn’t available here for now, so trying again won’t help yet. A resume.json or a LinkedIn export (.zip) still imports; or write the resume as JSON Resume (jsonresume.org/schema) and save that.'
      : 'The resume couldn’t be read just now. Try again in a minute.',
  });

/** A resume as a file for the model to look at. */
export interface ResumeFile {
  mediaType: string;
  bytes: Uint8Array;
}

const FILE_NOTE =
  'The resume is the attached file (a scan, photo or screenshot): read the text you can see in it.';

/** Resume text into JSON Resume, with a model. */
export class ResumeReader extends Context.Service<
  ResumeReader,
  {
    /** The model's name, kept with each import (null for no model). */
    readonly model: string;
    read(text: string): Effect.Effect<ModelReply, ImportFailed>;
    /** A resume the model reads as a file: a scanned PDF, a photo. */
    readFile(file: ResumeFile): Effect.Effect<ModelReply, ImportFailed>;
  }
>()('@repo/resume-import/ResumeReader') {
  /** On the LanguageModel given: OpenAI in production, a fake in tests. */
  static readonly layer = (model: string = MODEL) =>
    Layer.effect(
      ResumeReader,
      Effect.gen(function* () {
        const language = yield* LanguageModel.LanguageModel;
        const ask = (content: Prompt.UserMessageEncoded['content']) =>
          LanguageModel.generateObject({
            objectName: 'json_resume',
            schema: ModelReply,
            prompt: [
              { role: 'system', content: INSTRUCTIONS },
              { role: 'user', content },
            ],
          }).pipe(
            Effect.map(({ value }) => value),
            Effect.provideService(LanguageModel.LanguageModel, language),
            Effect.tapError((e) =>
              Effect.logWarning('Resume import: the model failed', {
                error: e.message,
              })
            ),
            Effect.mapError((e) => readFailed(e.message)),
            Effect.withSpan('ResumeReader.read')
          );
        return ResumeReader.of({
          model,
          read: (text) => ask(text),
          readFile: (file) =>
            ask([
              { type: 'text', text: FILE_NOTE },
              { type: 'file', mediaType: file.mediaType, data: file.bytes },
            ]),
        });
      })
    );
}

/**
 * A ResumeReader on OpenAI with OPENAI_API_KEY. Without the key (local
 * development) each read fails, saying so; LinkedIn exports, which need no
 * model, still import.
 */
export const ResumeReaderFromEnv: Layer.Layer<ResumeReader> = Layer.unwrap(
  Effect.gen(function* () {
    const key = yield* Config.option(Config.Redacted('OPENAI_API_KEY'));
    const noKey = Effect.fail(
      new ImportFailed({ message: 'OPENAI_API_KEY is not set' })
    );
    if (Option.isNone(key)) {
      return Layer.succeed(
        ResumeReader,
        ResumeReader.of({
          model: MODEL,
          read: () => noKey,
          readFile: () => noKey,
        })
      );
    }
    return ResumeReader.layer().pipe(
      Layer.provide(
        OpenAiLanguageModel.layer({
          model: MODEL,
          // People wait on the page while it reads. Priority processing
          // measured 15s against 33-43s for the same resume and the same
          // output (2026-11-28), at about twice the price per token.
          config: { reasoning: { effort: 'low' }, service_tier: 'priority' },
        })
      ),
      Layer.provide(OpenAiClient.layer({ apiKey: key.value })),
      Layer.provide(FetchHttpClient.layer)
    );
  }).pipe(Effect.orDie)
);
