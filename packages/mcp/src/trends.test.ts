import { afterEach, describe, expect, it } from 'vitest';
import { connect, disposeEndpoint, setup } from './test/endpoint';

afterEach(disposeEndpoint);

describe('hiring trends tools', () => {
  it('give the market, and say when a skill has too few posts', async () => {
    const { handler, key } = await setup();
    const { call } = await connect(handler, key);
    const trends = await call('get_hiring_trends', {});
    expect(trends).toMatchObject({
      isError: false,
      value: { url: 'https://jsonresume.org/jobs/trends', months: [] },
    });
    expect(await call('get_skill_trend', { skill: 'COBOL' })).toMatchObject({
      isError: true,
      value: { kind: 'not_tracked' },
    });
  });
});
