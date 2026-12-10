import { afterEach, describe, expect, it } from 'vitest';
import { connect, disposeEndpoint, setup } from './test/endpoint';

afterEach(disposeEndpoint);

describe('feedback tools', () => {
  it('reads the week’s question and sends an answer with a comment', async () => {
    const { handler, key } = await setup();
    const { call } = await connect(handler, key);
    const question = (await call('get_feedback_question')).value as {
      id: string;
      scores: string[];
    };
    expect(question.scores).toEqual(['sad', 'okay', 'happy']);
    const sent = await call('send_feedback', {
      score: 'okay',
      comment: 'Let me pick a theme per variant',
      may_reply: true,
    });
    expect(sent.value).toEqual({ question: question.id, saved: true });
  });

  it('refuses a score that is not one of the three', async () => {
    const { handler, key } = await setup();
    const { send } = await connect(handler, key);
    // Refused before the tool runs: the answer is not a result.
    const result = await send('tools/call', {
      name: 'send_feedback',
      arguments: { score: 'great' },
    });
    expect(result).toBeUndefined();
  });
});
