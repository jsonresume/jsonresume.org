import { track } from '@repo/posthog/browser';

/**
 * What /start tracks, to see where people leave it: each step reached,
 * each import's outcome (never its text), a file refused before sending
 * (by extension, never its name), a picker closed empty, the click to
 * save, and a saved draft picked up again. Plain values only, as every browser event.
 */
export const startEvent = (
  event:
    | 'start_step'
    | 'start_import_result'
    | 'start_save_clicked'
    | 'start_file_refused'
    | 'start_file_cancelled'
    | 'start_draft_resumed',
  properties: Readonly<Record<string, string | number | boolean | null>>
) => track(event, properties);
