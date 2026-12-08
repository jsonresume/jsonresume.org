import { Option, Schema } from 'effect';
import type { HttpServerResponse } from 'effect/http';

const Reply = Schema.fromJsonString(
  Schema.Struct({
    error: Schema.optional(Schema.Struct({ code: Schema.Number })),
    result: Schema.optional(
      Schema.Struct({
        isError: Schema.optional(Schema.Boolean),
        content: Schema.optional(
          Schema.Array(Schema.Struct({ text: Schema.optional(Schema.String) }))
        ),
      })
    ),
  })
);

/** A tool's failure as its handler wrote it: { "_tag": "ImportFailed", ... }. */
const Failure = Schema.fromJsonString(
  Schema.Struct({
    _tag: Schema.String,
    kind: Schema.optional(Schema.String),
    message: Schema.optional(Schema.String),
  })
);

export interface Outcome {
  ok: boolean;
  /** What failed, by kind only (never the message, which can quote a resume). */
  error: string | null;
  /**
   * For a failure no kind names ("tool_error", or a tag without a kind):
   * the first line of its message, cut short, for the server log only, so
   * the next one can be named. Never sent to analytics.
   */
  detail?: string;
}

/** A message's first line, short enough for a log line. */
const firstLine = (text: string) => (text.split('\n')[0] ?? '').slice(0, 120);

/** Effect's text for a tool that failed with a defect (logged on the server). */
const INTERNAL = 'Tool execution failed due to an internal server error.';

/**
 * A failure written as text rather than a tagged JSON failure: from MCP
 * 2025-11-25 on, arguments that don't fit a tool's parameters come back as
 * a tool error ("Invalid parameters for tool 'x': Expected never\n at
 * [\"username\"]") so the agent can correct itself. Named by what was wrong,
 * and the argument when it is one of ours (never an agent's own key or value).
 */
export const textFailure = (text: string): string => {
  if (text === INTERNAL) return 'internal';
  const invalid =
    /^Invalid parameters for tool '[^']*': ([^\n]*)(?:\n\s*at \["([A-Za-z_]+)"\])?/.exec(
      text
    );
  if (!invalid) return 'tool_error';
  const [, issue = '', key] = invalid;
  if (issue.startsWith('Expected never'))
    return 'invalid_params:unknown_argument';
  const what = issue.startsWith('Missing key') ? 'missing' : 'wrong_type';
  return (
    key ? `invalid_params:${what}:${key}` : `invalid_params:${what}`
  ).slice(0, 64);
};

/** The JSON-RPC message in a response body: plain JSON, or the last event of a stream. */
const message = (text: string) =>
  text.trimStart().startsWith('{')
    ? text
    : text
        .split('\n')
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).trim())
        .pop();

/**
 * Whether a tools/call worked, from its response: a JSON-RPC error
 * ("rpc_-32602"), a result marked isError (named by the failure's tag and
 * kind, "ToolError:no_variant", else by textFailure), or a result.
 * Undefined when the body isn't at hand (a stream still open).
 */
export const toolOutcome = (
  response: HttpServerResponse.HttpServerResponse
): Outcome | undefined => {
  const body = response.body;
  if (body._tag !== 'Uint8Array') return undefined;
  const text = message(body.text ?? new TextDecoder().decode(body.body));
  if (text === undefined) return undefined;
  const reply = Schema.decodeUnknownOption(Reply)(text);
  if (Option.isNone(reply)) return undefined;
  const { error, result } = reply.value;
  if (error) return { ok: false, error: `rpc_${error.code}` };
  if (!result?.isError) return { ok: true, error: null };
  const written = result.content?.[0]?.text ?? '';
  return Option.match(Schema.decodeUnknownOption(Failure)(written), {
    onNone: () => {
      const kind = textFailure(written);
      return kind === 'tool_error'
        ? { ok: false, error: kind, detail: firstLine(written) }
        : { ok: false, error: kind };
    },
    onSome: (f) =>
      f.kind
        ? { ok: false, error: `${f._tag}:${f.kind}`.slice(0, 64) }
        : {
            ok: false,
            error: f._tag.slice(0, 64),
            detail: firstLine(f.message ?? ''),
          },
  });
};
