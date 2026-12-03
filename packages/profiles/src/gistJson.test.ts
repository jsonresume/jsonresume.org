import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { parseGistJson } from './gistJson';

const read = (text: string) =>
  Effect.runPromise(Effect.result(parseGistJson(text)));

describe('parseGistJson', () => {
  it('reads plain JSON', async () => {
    expect(await read('{"basics":{"name":"Ada"}}')).toMatchObject({
      success: { basics: { name: 'Ada' } },
    });
  });

  it('lets trailing commas and comments through', async () => {
    const text = `{
      // where she lives
      "basics": { "name": "Ada", "location": { "city": "London", }, },
      "work": [ { "name": "Engines" }, ],
    }`;
    expect(await read(text)).toMatchObject({
      success: {
        basics: { name: 'Ada', location: { city: 'London' } },
        work: [{ name: 'Engines' }],
      },
    });
  });

  it('says where a real mistake is', async () => {
    const result = await read('{\n  "a": 1\n  "b": 2\n}');
    expect(result).toMatchObject({
      failure: expect.stringContaining('line 3 column 3'),
    });
  });

  it('fails on an empty file and on text that only looks like JSON', async () => {
    expect(await read('')).toMatchObject({ _tag: 'Failure' });
    expect(await read('{"a": 1 "b": 2,}')).toMatchObject({ _tag: 'Failure' });
  });
});
