import { describe, expect, it } from 'vitest';
import { readFailed } from './reader';

describe('readFailed', () => {
  it('says plainly when the model account refuses, and what still works', () => {
    for (const message of [
      'OpenAiClient.createResponse: Quota exhausted. Check your account billing and usage limits.',
      'Incorrect API key provided (401)',
      'Your credit balance is too low',
    ]) {
      const failed = readFailed(message);
      expect(failed._tag).toBe('ImportFailed');
      expect(failed.message).toContain('trying again won’t help yet');
      expect(failed.message).toContain('resume.json');
    }
  });

  it('asks to try again for failures that clear: rate limits, timeouts', () => {
    for (const message of [
      'Rate limit reached for requests (429)',
      'Request timed out',
      'Transport error',
    ])
      expect(readFailed(message).message).toBe(
        'The resume couldn’t be read just now. Try again in a minute.'
      );
  });
});
