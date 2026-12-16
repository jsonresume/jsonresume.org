import { track } from '@repo/posthog/browser';

/**
 * What the editor tracks, to see where its visitors stop (221 a week, a
 * third of whom saved): opening it, the first change, each save and each
 * failed one, with no resume yet which way in was chosen, and after a
 * save with only the basics whether the next section was taken, and the
 * answer when leaving for another page with unsaved changes. Never the
 * resume's text; plain values only.
 */
export const editorEvent = (
  event:
    | 'editor_opened'
    | 'editor_edited'
    | 'editor_saved'
    | 'editor_save_failed'
    | 'editor_start_chosen'
    | 'editor_next_section'
    | 'editor_leave_prompt',
  properties: Readonly<Record<string, string | number | boolean | null>>
) => track(event, properties);
