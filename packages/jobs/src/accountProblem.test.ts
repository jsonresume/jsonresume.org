import { describe, expect, it } from 'vitest';
import { accountProblem } from './parser';

describe('accountProblem', () => {
  it('blames the model account for credit, quota, rate and key failures', () => {
    for (const message of [
      'OpenAiClient.createEmbedding: Quota exhausted. Check your account billing and usage limits.',
      'insufficient_quota: credit_balance_exhausted',
      'Rate limit reached for requests',
      'HTTP 429 Too Many Requests',
      '401 Unauthorized',
      'Incorrect API key provided: invalid_api_key',
    ])
      expect(accountProblem(message)).toBe(true);
  });

  it('blames the post for anything else, so it uses up an attempt', () => {
    for (const message of [
      'Expected string, got null at ["title"]',
      'The model returned no JSON',
      'Request timed out after 60000ms',
    ])
      expect(accountProblem(message)).toBe(false);
  });
});
