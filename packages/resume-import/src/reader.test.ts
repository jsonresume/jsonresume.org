import { AiError } from 'effect/ai';
import { describe, expect, it } from 'vitest';
import { readFailed } from './reader';

const failure = (reason: AiError.AiErrorReason) =>
  readFailed(
    AiError.make({ module: 'OpenAiClient', method: 'createResponse', reason })
  );

const AGAIN = 'The resume couldn’t be read just now. Try again in a minute.';

describe('readFailed', () => {
  it('says plainly when the model account refuses, and what still works', () => {
    for (const reason of [
      new AiError.QuotaExhaustedError({}),
      new AiError.AuthenticationError({ kind: 'InvalidKey' }),
      new AiError.AuthenticationError({ kind: 'InsufficientPermissions' }),
    ]) {
      const failed = failure(reason);
      expect(failed._tag).toBe('ImportFailed');
      expect(failed.message).toContain('trying again won’t help yet');
      expect(failed.message).toContain('save_resume');
    }
  });

  it('asks to try again for failures that clear: rate limits, the provider', () => {
    expect(failure(new AiError.RateLimitError({})).message).toBe(AGAIN);
    expect(
      failure(
        new AiError.InternalProviderError({ description: 'Server error' })
      ).message
    ).toBe(AGAIN);
  });
});
