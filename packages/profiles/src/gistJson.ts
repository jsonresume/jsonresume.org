import { Effect } from 'effect';
import { parse, type ParseError } from 'jsonc-parser';

const LENIENT = { allowTrailingComma: true, disallowComments: false };

/**
 * A gist file's JSON. Trailing commas and comments are let through: on
 * 2026-12-03, 19 of the 46 resume.json gists that wouldn't parse failed
 * only on a trailing comma, and 2 on a `//` comment, so their pages
 * showed an error instead of the resume. Anything else fails with the
 * parser's own message, which says where ("…at position 330 (line 13
 * column 7)").
 */
export const parseGistJson = (text: string) =>
  Effect.try({
    try: (): unknown => JSON.parse(text),
    catch: (e) => (e instanceof Error ? e.message : 'Not valid JSON'),
  }).pipe(
    Effect.catch((message) => {
      const errors: Array<ParseError> = [];
      const value: unknown = parse(text, errors, LENIENT);
      return errors.length === 0 && value !== undefined
        ? Effect.logInfo('gist json read leniently').pipe(Effect.as(value))
        : Effect.fail(message);
    })
  );
