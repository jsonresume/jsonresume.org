import { OpenAiClient, OpenAiLanguageModel } from '@effect/ai-openai';
import type { UserRecord } from '@repo/accounts';
import {
  accountProblem,
  type CopilotEvent,
  type CopilotMessage,
} from '@repo/api';
import { AgentHandlers, AgentToolkit, McpActor, McpCaller } from '@repo/mcp';
import {
  Cause,
  Config,
  Context,
  Effect,
  Formatter,
  Layer,
  Option,
  Ref,
  Stream,
} from 'effect';
import { type AiError, Chat, type LanguageModel } from 'effect/ai';
import { FetchHttpClient } from 'effect/http';
import { refused, silent, unavailable } from './replies';
import { system } from './prompt';

/** Tool rounds in one reply, at most: enough to look things up and act. */
const MAX_STEPS = 8;
/** Earlier messages kept, so long conversations stay within the model's reach. */
const HISTORY = 30;

/**
 * Pathways' copilot: a conversation with an OpenAI model that has every MCP
 * tool, acting as the signed-in user. A reply streams as CopilotEvents: its
 * text as it's written, and each tool it uses.
 */
export class Copilot extends Context.Service<
  Copilot,
  {
    reply(
      user: UserRecord,
      messages: ReadonlyArray<CopilotMessage>
    ): Stream.Stream<CopilotEvent>;
  }
>()('@repo/pathways/Copilot') {
  /** Needs AgentHandlers' services (Accounts, AnalyticsStore, Explore, JobBoard, JobMatcher). */
  static readonly layer = Layer.effect(
    Copilot,
    Effect.gen(function* () {
      const key = yield* Config.option(Config.Redacted('OPENAI_API_KEY'));
      const name = yield* Config.String('PATHWAYS_MODEL').pipe(
        Config.withDefault('gpt-6-luna')
      );
      if (Option.isNone(key)) return Copilot.of({ reply: () => unavailable });
      // Not strict: the resume tools take free-form JSON (a whole resume, a
      // section), which strict function schemas can't describe.
      const model = yield* OpenAiLanguageModel.model(name, {
        reasoning: { effort: 'low' },
        strictJsonSchema: false,
      }).captureRequirements.pipe(
        Effect.provide(
          OpenAiClient.layer({ apiKey: key.value }).pipe(
            Layer.provide(FetchHttpClient.layer)
          )
        )
      );

      return Copilot.of({ reply: yield* replyWith(model) });
    })
  ).pipe(Layer.provide(AgentHandlers));

  /** With a given model (tests use a scripted one). */
  static readonly layerWith = (
    model: Layer.Layer<LanguageModel.LanguageModel>
  ) =>
    Layer.effect(
      Copilot,
      Effect.map(replyWith(model), (reply) => Copilot.of({ reply }))
    ).pipe(Layer.provide(AgentHandlers));
}

/** Replies with this model and every MCP tool. */
const replyWith = (model: Layer.Layer<LanguageModel.LanguageModel>) =>
  Effect.gen(function* () {
    const toolkit = yield* AgentToolkit;
    const reply = (user: UserRecord, messages: ReadonlyArray<CopilotMessage>) =>
      Stream.unwrap(
        Effect.gen(function* () {
          const today = new Date().toISOString().slice(0, 10);
          const chat = yield* Chat.fromPrompt([
            { role: 'system', content: system(user.username, today) },
            ...messages.slice(-HISTORY),
          ]);
          const usedTools = yield* Ref.make(false);
          // Whether the reply said anything: a model out of credit ends the
          // stream with nothing (2026-12-13), which showed an empty bubble.
          const said = yield* Ref.make(false);

          const step = (
            n: number
          ): Stream.Stream<CopilotEvent, AiError.AiError> =>
            chat.streamText({ prompt: [], toolkit }).pipe(
              Stream.provide(model),
              Stream.flatMap((part): Stream.Stream<CopilotEvent> => {
                switch (part.type) {
                  case 'text-delta':
                    return Stream.fromEffect(
                      Ref.set(said, true).pipe(
                        Effect.as<CopilotEvent>({
                          type: 'text',
                          delta: part.delta,
                        })
                      )
                    );
                  case 'error':
                    return Stream.fromEffect(
                      Effect.logWarning('Pathways model error', {
                        error: Formatter.format(part.error).slice(0, 500),
                      }).pipe(
                        Effect.andThen(Ref.set(said, true)),
                        Effect.as<CopilotEvent>(
                          accountProblem(Formatter.format(part.error))
                            ? refused
                            : silent
                        )
                      )
                    );
                  case 'tool-call':
                    return Stream.fromEffect(
                      Ref.set(usedTools, true).pipe(
                        Effect.andThen(Ref.set(said, true)),
                        Effect.as<CopilotEvent>({
                          type: 'tool',
                          id: part.id,
                          name: part.name,
                          status: 'running',
                        })
                      )
                    );
                  case 'tool-result':
                    return Stream.make({
                      type: 'tool',
                      id: part.id,
                      name: part.name,
                      status: part.isFailure ? 'error' : 'done',
                    });
                  default:
                    return Stream.empty;
                }
              }),
              // After a round of tools, the model reads their results and goes on.
              Stream.concat(
                Stream.unwrap(
                  Effect.gen(function* () {
                    const again = yield* Ref.getAndSet(usedTools, false);
                    return again && n < MAX_STEPS ? step(n + 1) : Stream.empty;
                  })
                )
              )
            );

          return step(1).pipe(
            Stream.concat(
              Stream.unwrap(
                Effect.map(Ref.get(said), (spoke) =>
                  spoke
                    ? Stream.make({ type: 'done' as const })
                    : Stream.make(silent, { type: 'done' as const })
                )
              )
            ),
            Stream.provideService(McpCaller, user),
            // Its saves show in the resume's history as Pathways'.
            Stream.provideService(McpActor, {
              kind: 'assistant',
              id: null,
              name: 'Pathways',
            })
          );
        })
      ).pipe(
        Stream.catchCause((cause) =>
          Stream.fromEffect(
            // Each error's message, never its stack (a frame at :429:).
            Cause.prettyErrors(cause).some((e) => accountProblem(e.message))
              ? Effect.logWarning('Pathways model account refused').pipe(
                  Effect.as(refused)
                )
              : Effect.logError('Pathways reply failed', cause).pipe(
                  Effect.as<CopilotEvent>({
                    type: 'error',
                    message: 'Something went wrong. Try again in a moment.',
                  })
                )
          )
        )
      );

    return reply;
  });
