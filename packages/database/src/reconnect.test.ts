import { Effect, Fiber } from 'effect';
import { TestClock } from 'effect/testing';
import { SqlError } from 'effect/sql';
import { describe, expect, it } from 'vitest';
import { isConnectionLost, retryLostConnection } from './reconnect';

const refused = () =>
  new SqlError.SqlError({
    reason: new SqlError.ConnectionError({
      cause: new Error('connect ECONNREFUSED 127.0.0.1:5432'),
      message: 'PgConnection: Failed to connect',
    }),
  });

const syntax = () =>
  new SqlError.SqlError({
    reason: new SqlError.SqlSyntaxError({ cause: new Error('syntax') }),
  });

/** Fails `times` times with `error` (or dies with it), then succeeds. */
const flaky = (times: number, error: () => unknown, die = false) => {
  let calls = 0;
  const effect = Effect.suspend(() =>
    ++calls <= times
      ? die
        ? Effect.die(error())
        : Effect.fail(error())
      : Effect.succeed('page')
  );
  return { effect, calls: () => calls };
};

const run = <A, E>(effect: Effect.Effect<A, E>) =>
  Effect.runPromise(
    Effect.gen(function* () {
      const fiber = yield* Effect.forkChild(Effect.exit(effect));
      yield* TestClock.adjust('30 seconds');
      return yield* Fiber.join(fiber);
    }).pipe(Effect.provide(TestClock.layer()))
  );

describe('retryLostConnection', () => {
  it('rides out a restart, whether the store failed or died', async () => {
    for (const die of [false, true]) {
      const read = flaky(3, refused, die);
      const exit = await run(retryLostConnection(read.effect));
      expect(exit._tag).toBe('Success');
      expect(read.calls()).toBe(4);
    }
  });

  it('gives up after about 8 seconds of refusals', async () => {
    const read = flaky(100, refused);
    const exit = await run(retryLostConnection(read.effect));
    expect(exit._tag).toBe('Failure');
    expect(read.calls()).toBe(6);
  });

  it('never repeats any other error', async () => {
    const read = flaky(1, syntax);
    const exit = await run(retryLostConnection(read.effect));
    expect(exit._tag).toBe('Failure');
    expect(read.calls()).toBe(1);
    expect(isConnectionLost(syntax())).toBe(false);
    expect(isConnectionLost(refused())).toBe(true);
  });
});
