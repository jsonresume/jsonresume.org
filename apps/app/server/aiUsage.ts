import { Duration, Effect, Layer, Option, Schedule, Tracer } from 'effect';

/** One feature's model calls since the last line was written. */
interface Tally {
  feature: string;
  model: string;
  tier: string;
  calls: number;
  input: number;
  output: number;
}

const number = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) ? value : 0;
const text = (value: unknown, fallback: string) =>
  typeof value === 'string' && value !== '' ? value : fallback;

/** The nearest span above a model call that names what asked for it. */
const featureOf = (span: Tracer.Span): string => {
  let at: Tracer.AnySpan | undefined = Option.getOrUndefined(span.parent);
  while (at) {
    if (
      at._tag === 'Span' &&
      !/^(OpenAi|LanguageModel|EmbeddingModel)/.test(at.name)
    )
      return at.name;
    at = at._tag === 'Span' ? Option.getOrUndefined(at.parent) : undefined;
  }
  return 'unknown';
};

/**
 * Counts every model call's tokens from the spans effect/ai annotates
 * (gen_ai.usage.*), by feature, model and service tier, and logs them as
 * "AI usage" lines once a minute and when the process ends: the budget is
 * about 30 cents a day (2026-12-13) and the usage API needs an admin key.
 * Cached input isn't annotated, so costs read from this are upper bounds.
 */
export const AiUsageLog = Layer.unwrap(
  Effect.gen(function* () {
    const tallies = new Map<string, Tally>();
    const record = (span: Tracer.Span) => {
      const a = span.attributes;
      const input = number(a.get('gen_ai.usage.input_tokens'));
      const output = number(a.get('gen_ai.usage.output_tokens'));
      if (input === 0 && output === 0) return;
      const model = text(
        a.get('gen_ai.response.model'),
        text(a.get('gen_ai.request.model'), '?')
      );
      const tier = text(a.get('openai.response.service_tier'), 'default');
      const feature = featureOf(span);
      const key = `${feature}|${model}|${tier}`;
      const t = tallies.get(key) ?? {
        feature,
        model,
        tier,
        calls: 0,
        input: 0,
        output: 0,
      };
      tallies.set(key, {
        ...t,
        calls: t.calls + 1,
        input: t.input + input,
        output: t.output + output,
      });
    };
    const flush = Effect.suspend(() => {
      const lines = [...tallies.values()];
      tallies.clear();
      return Effect.forEach(lines, (t) => Effect.logInfo('AI usage', t), {
        discard: true,
      });
    });
    yield* Effect.addFinalizer(() => flush);
    yield* Effect.forkScoped(
      Effect.repeat(flush, Schedule.spaced(Duration.minutes(1)))
    );
    const tracer = Tracer.make({
      span(options) {
        const span = new Tracer.NativeSpan(options);
        const end = span.end.bind(span);
        span.end = (endTime, exit) => {
          end(endTime, exit);
          record(span);
        };
        return span;
      },
    });
    return Layer.succeed(Tracer.Tracer, tracer);
  })
);
