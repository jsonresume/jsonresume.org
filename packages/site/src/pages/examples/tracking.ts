import { track } from '@repo/posthog/browser';

/**
 * What an example page tracks, to see whether showing the example in a
 * theme helps: each theme picked in its frame (the first one shows by
 * itself, so it isn't counted). Our own ids only.
 */
export const exampleThemeViewed = (example: string, theme: string) =>
  track('example_theme_viewed', { example, theme });
