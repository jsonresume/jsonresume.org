import { Effect, Layer, Logger, Redacted } from 'effect';
import { HttpClient, HttpClientResponse } from 'effect/http';
import { describe, expect, it } from 'vitest';
import { resendMailer } from './mailer';

const mail = { to: 'ada@example.com', subject: 'Hi', text: 'Hello' };

/** A Resend that answers each request with the next status in `statuses`. */
const fakeResend = (statuses: Array<number>, body = '{}') => {
  const sent: Array<number> = [];
  const layer = Layer.succeed(
    HttpClient.HttpClient,
    HttpClient.make((request) =>
      Effect.sync(() => {
        sent.push(Date.now());
        const status = statuses.shift() ?? 200;
        return HttpClientResponse.fromWeb(
          request,
          new Response(body, { status })
        );
      })
    )
  );
  return { sent, layer };
};

const run = (layer: Layer.Layer<HttpClient.HttpClient>, sends: number) =>
  Effect.runPromise(
    Effect.gen(function* () {
      const mailer = yield* resendMailer(Redacted.make('key'), 'from@x.y');
      yield* Effect.all(
        Array.from({ length: sends }, () => mailer.send(mail)),
        { concurrency: 'unbounded' }
      );
    }).pipe(Effect.provide(layer))
  );

describe('resendMailer', () => {
  it('sends one at a time, spaced out, even when asked all at once', async () => {
    const { sent, layer } = fakeResend([]);
    await run(layer, 3);
    expect(sent).toHaveLength(3);
    for (let i = 1; i < sent.length; i++)
      expect((sent[i] ?? 0) - (sent[i - 1] ?? 0)).toBeGreaterThanOrEqual(550);
  });

  it('retries a send Resend refused for its rate limit', async () => {
    const { sent, layer } = fakeResend([429]);
    await run(layer, 1);
    expect(sent).toHaveLength(2);
  });

  it('gives up on other errors without retrying', async () => {
    const { sent, layer } = fakeResend([422]);
    await run(layer, 1);
    expect(sent).toHaveLength(1);
  });

  it('logs why Resend refused a send', async () => {
    const body = JSON.stringify({
      statusCode: 422,
      name: 'invalid_parameter',
      message: 'Invalid `to` field.',
    });
    const { layer } = fakeResend([422], body);
    const logged: Array<unknown> = [];
    const capture = Logger.layer([
      Logger.make(({ message }) => {
        logged.push(message);
      }),
    ]);
    await Effect.runPromise(
      Effect.gen(function* () {
        const mailer = yield* resendMailer(Redacted.make('key'), 'from@x.y');
        yield* mailer.send(mail);
      }).pipe(Effect.provide(Layer.merge(layer, capture)))
    );
    expect(JSON.stringify(logged)).toContain('invalid_parameter');
  });

  it('tells a refused address from a failure worth retrying', async () => {
    const outcome = async (status: number) => {
      const { layer } = fakeResend([status, status, status, status, status]);
      return Effect.runPromise(
        Effect.gen(function* () {
          const mailer = yield* resendMailer(Redacted.make('key'), 'f@x.y');
          return yield* mailer.deliver(mail);
        }).pipe(Effect.provide(layer))
      );
    };
    expect(await outcome(200)).toBe('sent');
    expect(await outcome(422)).toBe('refused');
    expect(await outcome(400)).toBe('refused');
    expect(await outcome(401)).toBe('failed');
    expect(await outcome(403)).toBe('failed');
    expect(await outcome(500)).toBe('failed');
  });
});
