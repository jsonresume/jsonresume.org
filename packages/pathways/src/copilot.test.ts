import { Accounts } from '@repo/accounts';
import { accountsStack } from '@repo/accounts/stack';
import { PgAnalyticsStore } from '@repo/analytics/sql';
import { Explore } from '@repo/explore';
import { HiringTrendsService } from '@repo/hiring-trends';
import { embedderFrom, JobBoard, JobMatcher } from '@repo/jobs';
import { Effect, Layer, Stream } from 'effect';
import { LanguageModel } from 'effect/ai';
import { expect, it } from 'vitest';
import { Copilot } from './copilot';
import { plainCareers } from '@repo/careers/testing';
import {
  emptyReply,
  fakeReader,
  testImporter,
} from '@repo/resume-import/testing';

/**
 * A model that first asks for get_account, then, seeing its result in the
 * conversation, answers with the username it found.
 */
const scriptedModel = Layer.effect(
  LanguageModel.LanguageModel,
  LanguageModel.make({
    generateText: () => Effect.succeed([]),
    streamText: (options) => {
      const result = options.prompt.content
        .flatMap((m) => (m.role === 'tool' ? m.content : []))
        .find((part) => part.type === 'tool-result');
      if (!result) {
        return Stream.make({
          type: 'tool-call',
          id: 'call-1',
          name: 'get_account',
          params: {},
        });
      }
      const username = JSON.stringify(result.result).match(
        /"username":"([^"]+)"/
      )?.[1];
      return Stream.make(
        { type: 'text-delta', id: 't', delta: 'You are ' },
        { type: 'text-delta', id: 't', delta: `@${username}.` }
      );
    },
  })
);

/** The copilot's replies to "Who am I?" from a new account, with this model. */
const replies = async (model: Layer.Layer<LanguageModel.LanguageModel>) => {
  const stack = accountsStack();
  const services = Layer.mergeAll(
    PgAnalyticsStore,
    JobBoard.layer,
    Explore.layer,
    JobMatcher.layer.pipe(
      Layer.provide(embedderFrom(() => new Float32Array(3072)))
    ),
    testImporter(fakeReader(emptyReply).layer)
  ).pipe(Layer.provideMerge(stack.layer));
  const withCareers = Layer.mergeAll(
    services,
    plainCareers.pipe(Layer.provide(services)),
    HiringTrendsService.layer.pipe(Layer.provide(services))
  );
  return Effect.runPromise(
    Effect.gen(function* () {
      const accounts = yield* Accounts;
      const { user } = yield* accounts.signUp({
        email: 'ada@example.com',
        password: 'correct horse battery',
        username: 'ada',
      });
      const copilot = yield* Copilot;
      return yield* Stream.runCollect(
        copilot.reply(user, [{ role: 'user', content: 'Who am I?' }])
      );
    }).pipe(
      Effect.provide(
        Copilot.layerWith(model).pipe(Layer.provideMerge(withCareers))
      ),
      Effect.scoped
    )
  );
};

it('streams a reply that uses the tools as the user, then answers', async () => {
  const events = await replies(scriptedModel);
  expect(events).toEqual([
    { type: 'tool', id: 'call-1', name: 'get_account', status: 'running' },
    { type: 'tool', id: 'call-1', name: 'get_account', status: 'done' },
    { type: 'text', delta: 'You are ' },
    { type: 'text', delta: '@ada.' },
    { type: 'done' },
  ]);
});

/** A model that streams these parts and nothing else. */
const streaming = (parts: ReadonlyArray<Record<string, unknown>>) =>
  Layer.effect(
    LanguageModel.LanguageModel,
    LanguageModel.make({
      generateText: () => Effect.succeed([]),
      streamText: () => Stream.fromIterable(parts as never),
    })
  );

const couldNot = {
  type: 'error',
  message: 'Pathways couldn’t answer just now. Try again in a while.',
};

const refused = {
  type: 'error',
  message:
    'Pathways’ AI is unavailable for now, so it can’t answer. Everything else still works: your resume, themes, PDFs and the job board.',
};

it('says it could not answer when the model fails or says nothing', async () => {
  expect(
    await replies(streaming([{ type: 'error', error: new Error('boom') }]))
  ).toEqual([couldNot, { type: 'done' }]);
  expect(await replies(streaming([]))).toEqual([couldNot, { type: 'done' }]);
});

it('says the AI is unavailable when the model account refuses, not to try again', async () => {
  // Out of credit: an error part, once, not an empty bubble.
  expect(
    await replies(
      streaming([{ type: 'error', error: new Error('Quota exhausted') }])
    )
  ).toEqual([refused, { type: 'done' }]);
  // The request itself refused (429): the whole reply fails.
  const failing = Layer.effect(
    LanguageModel.LanguageModel,
    LanguageModel.make({
      generateText: () => Effect.succeed([]),
      streamText: () =>
        Stream.die(
          new Error('OpenAiClient.createResponse: 429 Quota exhausted')
        ),
    })
  );
  expect(await replies(failing)).toEqual([refused]);
  // A bug whose stack passes a line 429 is a bug, not the account (review).
  const bug = new Error('cannot read properties of undefined');
  bug.stack = `${bug.message}\n    at reply (server.js:429:13)`;
  const broken = Layer.effect(
    LanguageModel.LanguageModel,
    LanguageModel.make({
      generateText: () => Effect.succeed([]),
      streamText: () => Stream.die(bug),
    })
  );
  expect(await replies(broken)).toEqual([
    { type: 'error', message: 'Something went wrong. Try again in a moment.' },
  ]);
});
