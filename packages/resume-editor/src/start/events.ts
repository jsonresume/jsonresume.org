import { track, trackLeaving } from '@repo/posthog/browser';

/**
 * What /start tracks, to see where people leave it: each step reached
 * (and whether the visitor was signed in),
 * each import's outcome (never its text), how much of it needed checking
 * and correcting (counts only), a file refused before sending
 * (by extension, never its name), a picker closed empty, the click to
 * save (or the resume.json or a PDF taken instead), a saved draft picked up again, an
 * example begun from (its slug), and a signed-in visitor going to
 * the resume they have instead (1 in 5 who reach /start use the dashboard
 * too). Plain values only, as every browser event.
 */
export const startEvent = (
  event:
    | 'start_step'
    | 'start_review_done'
    | 'start_section'
    | 'start_import_result'
    | 'start_save_clicked'
    | 'start_file_refused'
    | 'start_file_cancelled'
    | 'start_draft_resumed'
    | 'start_example_chosen'
    | 'start_editor_opened'
    | 'start_json_downloaded'
    | 'start_pdf_downloaded'
    | 'start_job_ask'
    | 'start_job_ask_continued',
  properties: Readonly<Record<string, string | number | boolean | null>>,
  /** Sent as the page goes, as a click that leaves it is. */
  leaving = false
) => (leaving ? trackLeaving : track)(event, properties);
