import { HttpServerResponse } from 'effect/http';
import { describe, expect, it } from 'vitest';
import { textFailure, toolOutcome } from './toolOutcome';

const failed = (text: string) =>
  HttpServerResponse.text(
    JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      result: { isError: true, content: [{ type: 'text', text }] },
    })
  );

describe('textFailure', () => {
  it('names an argument the tool does not take, but never the argument', () => {
    expect(
      textFailure(
        'Invalid parameters for tool \'get_account\': Expected never\n  at ["username"]'
      )
    ).toBe('invalid_params:unknown_argument');
  });

  it('names a missing or mistyped argument of ours', () => {
    expect(
      textFailure(
        'Invalid parameters for tool \'get_variant\': Missing key\n  at ["slug"]'
      )
    ).toBe('invalid_params:missing:slug');
    expect(
      textFailure(
        'Invalid parameters for tool \'update_resume_section\': Expected a valid JSON string\n  at ["value"]'
      )
    ).toBe('invalid_params:wrong_type:value');
  });

  it('tells a server fault from any other text', () => {
    expect(
      textFailure('Tool execution failed due to an internal server error.')
    ).toBe('internal');
    expect(textFailure('Something about a resume')).toBe('tool_error');
  });
});

describe('toolOutcome', () => {
  it('reads a text failure from the response', () => {
    expect(
      toolOutcome(
        failed(
          'Invalid parameters for tool \'get_hidden_fields\': Expected never\n  at ["foo"]'
        )
      )
    ).toEqual({ ok: false, error: 'invalid_params:unknown_argument' });
  });

  it('names a tagged failure by its tag and kind', () => {
    expect(
      toolOutcome(
        failed(
          JSON.stringify({
            _tag: 'ToolError',
            kind: 'no_variant',
            message: 'x',
          })
        )
      )
    ).toEqual({ ok: false, error: 'ToolError:no_variant' });
  });

  it('keeps the first line of a failure no kind names, for the log', () => {
    expect(toolOutcome(failed('Session expired\nmore'))).toEqual({
      ok: false,
      error: 'tool_error',
      detail: 'Session expired',
    });
    expect(
      toolOutcome(
        failed(JSON.stringify({ _tag: 'ToolError', message: 'No gist found' }))
      )
    ).toEqual({ ok: false, error: 'ToolError', detail: 'No gist found' });
  });
});
