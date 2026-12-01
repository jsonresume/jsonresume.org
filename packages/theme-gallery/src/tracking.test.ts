import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGalleryTracking, type GalleryState } from './tracking';

const track = vi.hoisted(() => vi.fn());
vi.mock('@repo/posthog/browser', () => ({ track }));

const none: GalleryState = {
  open: null,
  query: '',
  style: null,
  layout: null,
  color: null,
  sort: null,
  results: 228,
};

describe('useGalleryTracking', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    track.mockClear();
  });

  it('tracks each theme opened in the preview', () => {
    const { rerender } = renderHook(useGalleryTracking, {
      initialProps: none,
    });
    expect(track).not.toHaveBeenCalled();
    rerender({ ...none, open: 'kendall' });
    expect(track).toHaveBeenCalledWith('theme_previewed', { theme: 'kendall' });
  });

  it('tracks settled filters once, without the search words', () => {
    const { rerender } = renderHook(useGalleryTracking, {
      initialProps: none,
    });
    rerender({ ...none, query: 'tw', results: 40 });
    rerender({ ...none, query: 'two col', results: 12 });
    vi.advanceTimersByTime(1000);
    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith('themes_filtered', {
      searched: true,
      style: null,
      layout: null,
      color: null,
      sort: null,
      results: 12,
    });
  });

  it('tracks nothing for the unfiltered gallery', () => {
    renderHook(useGalleryTracking, { initialProps: none });
    vi.advanceTimersByTime(5000);
    expect(track).not.toHaveBeenCalled();
  });
});
