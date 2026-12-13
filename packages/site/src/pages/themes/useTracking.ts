import { trackLeaving } from '@repo/posthog/browser';
import type { MouseEvent } from 'react';

/** The ways to use a theme the preview offers, named on each as data-action. */
const ACTIONS = [
  'use',
  'editor',
  'start',
  'signin',
  'copy-meta',
  'mcp',
] as const;
type Action = (typeof ACTIONS)[number];
const isAction = (value: string | null | undefined): value is Action =>
  (ACTIONS as ReadonlyArray<string>).includes(value ?? '');

/**
 * Which way to a theme people take from its preview (theme_use_action):
 * 17 people previewed themes in two days and 2 chose one in a week, and
 * nothing said whether they tried. Sends the action and the theme's slug,
 * one of ours; nothing about the person.
 */
export const themeUseClicks =
  (theme: string) => (event: MouseEvent<HTMLElement>) => {
    if (!(event.target instanceof Element)) return;
    const action = event.target
      .closest<HTMLElement>('[data-action]')
      ?.getAttribute('data-action');
    // The snippet counts only when its copy button is pressed.
    const copied = action !== 'copy-meta' || !!event.target.closest('button');
    if (isAction(action) && copied)
      // By beacon: most of these links leave the page (#1064).
      trackLeaving('theme_use_action', { action, theme });
  };
