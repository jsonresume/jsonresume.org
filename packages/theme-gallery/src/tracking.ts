import { track } from '@repo/posthog/browser';
import { useEffect } from 'react';

export interface GalleryState {
  /** The theme open in the preview, if any. */
  open: string | null;
  query: string;
  style: string | null;
  layout: string | null;
  color: string | null;
  sort: string | null;
  /** How many themes the filters leave. */
  results: number;
}

/** How long the filters must stay put before they count, so typing is one event. */
const SETTLE_MS = 1000;

/**
 * What the gallery tracks, to see whether people find a theme: each one
 * opened in the preview (only ?theme= changes, so no page view sees it),
 * and each settled set of filters with how many themes it left. Search
 * words are never sent, only whether there were any.
 */
export function useGalleryTracking(state: GalleryState) {
  const { open, query, style, layout, color, sort, results } = state;
  useEffect(() => {
    if (open) track('theme_previewed', { theme: open });
  }, [open]);

  const searched = query.trim().length > 0;
  useEffect(() => {
    if (!searched && !style && !layout && !color && !sort) return;
    const timer = setTimeout(
      () =>
        track('themes_filtered', {
          searched,
          style,
          layout,
          color,
          sort,
          results,
        }),
      SETTLE_MS
    );
    return () => clearTimeout(timer);
  }, [query, searched, style, layout, color, sort, results]);
}

/**
 * A filter taken away from a gallery that showed no theme, and how many
 * that brought back (NoThemes): which filters strand people.
 */
export const loosened = (filter: string, results: number) =>
  track('themes_loosened', { filter, results });
