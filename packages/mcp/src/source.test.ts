import { afterEach, describe, expect, it } from 'vitest';
import { connect, disposeEndpoint, setup } from './test/endpoint';

afterEach(disposeEndpoint);

describe('set_resume_source', () => {
  it('keeps the copy here, and says GitHub must be linked for the gist', async () => {
    const { handler, key, events } = await setup();
    const { call } = await connect(handler, key);
    expect(await call('set_resume_source', { source: 'stored' })).toEqual({
      isError: false,
      value: { source: 'stored' },
    });
    // An email account: the reason, and its kind for the analytics.
    expect(await call('set_resume_source', { source: 'gist' })).toEqual({
      isError: true,
      value: {
        _tag: 'ToolError',
        message: 'Link GitHub first to use your gist.',
        kind: 'InvalidResume',
      },
    });
    expect(
      events
        .filter((e) => e.event === 'mcp_tool_called')
        .map((e) => e.properties)
    ).toMatchObject([
      { tool: 'set_resume_source', ok: true, error: null },
      {
        tool: 'set_resume_source',
        ok: false,
        error: 'ToolError:InvalidResume',
      },
    ]);
  });
});
