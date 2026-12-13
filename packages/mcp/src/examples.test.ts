import { afterEach, describe, expect, it } from 'vitest';
import { connect, disposeEndpoint, setup } from './test/endpoint';

afterEach(disposeEndpoint);

describe('example resume tools', () => {
  it('list the examples by field and give one in full, with a link to start from it', async () => {
    const { handler, key } = await setup();
    const { call } = await connect(handler, key);
    const all = await call('list_examples', {});
    expect(all).toMatchObject({ isError: false });
    const listed = all.value as {
      examples: Array<{ slug: string; field: string; url: string }>;
      fields: string[];
    };
    expect(listed.examples.length).toBeGreaterThan(50);
    expect(listed.fields).toContain('Technology');
    expect(listed.examples).toContainEqual({
      slug: 'data-engineer',
      role: 'Data Engineer',
      field: 'Technology',
      url: 'https://jsonresume.org/examples/data-engineer',
    });
    const health = await call('list_examples', { field: 'healthcare' });
    const some = (health.value as typeof listed).examples;
    expect(some.length).toBeGreaterThan(0);
    for (const e of some) expect(e.field).toBe('Healthcare');

    const one = await call('get_example', { slug: ' Data-Engineer ' });
    expect(one).toMatchObject({
      isError: false,
      value: {
        slug: 'data-engineer',
        role: 'Data Engineer',
        url: 'https://jsonresume.org/examples/data-engineer',
        startUrl: 'https://jsonresume.org/start?example=data-engineer',
        resume: { basics: { label: expect.any(String) } },
      },
    });
    expect(await call('get_example', { slug: 'astronaut' })).toMatchObject({
      isError: true,
      value: { kind: 'not_found' },
    });
  });
});
