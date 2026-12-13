import { Effect, Layer, Logger } from 'effect';
import { describe, expect, it } from 'vitest';
import { AiUsageLog } from './aiUsage';

/** A model call as effect/ai records it: a span with gen_ai.* attributes. */
const modelCall = (input: number, output: number) =>
  Effect.void.pipe(
    Effect.tap(() =>
      Effect.annotateCurrentSpan({
        'gen_ai.usage.input_tokens': input,
        'gen_ai.usage.output_tokens': output,
        'gen_ai.response.model': 'gpt-6-luna',
        'openai.response.service_tier': 'priority',
      })
    ),
    Effect.withSpan('OpenAiLanguageModel.generateText')
  );

describe('AI usage log', () => {
  it('adds up model calls by the feature that made them, and logs them', async () => {
    const lines: Array<unknown> = [];
    const capture = Logger.make(({ message }) => {
      lines.push(message);
    });
    await Effect.runPromise(
      Effect.gen(function* () {
        yield* modelCall(100, 20).pipe(Effect.withSpan('Careers.prepare'));
        yield* modelCall(50, 5).pipe(Effect.withSpan('Careers.prepare'));
        yield* modelCall(7, 1).pipe(Effect.withSpan('Jobs.pipeline'));
        // Not a model call: nothing counted.
        yield* Effect.void.pipe(Effect.withSpan('Other'));
      }).pipe(
        Effect.provide(AiUsageLog.pipe(Layer.provide(Logger.layer([capture])))),
        Effect.scoped
      )
    );
    const usage = lines
      .flat()
      .filter(
        (m): m is Record<string, unknown> => typeof m === 'object' && m !== null
      );
    expect(usage).toEqual(
      expect.arrayContaining([
        {
          feature: 'Careers.prepare',
          model: 'gpt-6-luna',
          tier: 'priority',
          calls: 2,
          input: 150,
          output: 25,
        },
        {
          feature: 'Jobs.pipeline',
          model: 'gpt-6-luna',
          tier: 'priority',
          calls: 1,
          input: 7,
          output: 1,
        },
      ])
    );
    expect(usage).toHaveLength(2);
  });
});
