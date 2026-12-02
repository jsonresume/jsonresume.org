import { track } from '@repo/posthog/browser';

/**
 * What the editor tracks, to see where its visitors stop (221 a week, a
 * third of whom saved): opening it, the first change, each save and each
 * failed one. Never the resume's text; plain values only.
 */
export const editorEvent = (
  event:
    | 'editor_opened'
    | 'editor_edited'
    | 'editor_saved'
    | 'editor_save_failed',
  properties: Readonly<Record<string, string | number | boolean | null>>
) => track(event, properties);
