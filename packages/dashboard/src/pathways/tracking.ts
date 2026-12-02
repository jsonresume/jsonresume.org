import { track } from '@repo/posthog/browser';

/** Where a question to the copilot came from. */
export type AskedFrom = 'typed' | 'starter' | 'map' | 'link';

/**
 * What Pathways tracks, to see whether its copilot and tabs are used
 * (86 people opened it in two weeks and nothing said what they did there):
 * each tab opened, each question asked (where from, and how many came
 * before it) and how each reply ended. Never a question's or reply's text.
 */
export const pathwaysEvent = (
  event: 'pathways_tab' | 'copilot_asked' | 'copilot_replied',
  properties: Readonly<Record<string, string | number | boolean>>
) => track(event, properties);
