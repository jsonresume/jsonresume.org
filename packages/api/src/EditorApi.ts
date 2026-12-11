import { Schema } from 'effect';
import { HttpApiEndpoint, HttpApiGroup, HttpApiSchema } from 'effect/http-api';
import { ResumeSource } from './AccountApi';
import { Authentication } from './Authentication';
import { TooManyAttempts } from './errors';

/** The resume the editor opens: what /@username shows now. */
export const EditorResume = Schema.Struct({
  /** The saved copy, or the gist's when that is the source; null when there is none yet. */
  resume: Schema.Unknown,
  source: ResumeSource,
  /** The linked GitHub login, whose gist feeds the page when source is gist. */
  github: Schema.NullOr(Schema.String),
  /** Saves can be written to that gist (GitHub granted the gist permission). */
  gistWrite: Schema.Boolean,
  /**
   * With no resume yet: the one they last uploaded (on /start, within 30
   * days), as it was read, to open in place of an empty editor. Their own
   * copy in the browser lasts a day; the reminder email comes on day two.
   */
  uploaded: Schema.optional(
    Schema.NullOr(Schema.Struct({ resume: Schema.Unknown, at: Schema.String }))
  ),
});

/**
 * For the editor. Saving goes through account.saveResume; preview renders
 * an unsaved resume with any theme, as /@username would show it.
 */
export class EditorApi extends HttpApiGroup.make('editor')
  .add(
    HttpApiEndpoint.get('resume', '/resume', { success: EditorResume }),
    HttpApiEndpoint.post('preview', '/preview', {
      payload: Schema.Struct({ resume: Schema.Unknown, theme: Schema.String }),
      success: Schema.String.pipe(
        HttpApiSchema.asText({ contentType: 'text/html' })
      ),
      error: TooManyAttempts,
    })
  )
  .middleware(Authentication)
  .prefix('/editor') {}
