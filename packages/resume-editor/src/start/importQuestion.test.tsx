import { RegistryProvider } from '@effect/atom-react';
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearStartDraft } from './draft';
import { Preview } from './Preview';
import {
  startImportAtom,
  startResumeAtom,
  START_THEMES,
  startThemeAtom,
} from './state';

const track = vi.hoisted(() => vi.fn());
vi.mock('@repo/posthog/browser', () => ({ track, trackLeaving: track }));

const imported = (withoutAi: boolean) => ({
  resume: {},
  confidence: {},
  kind: 'pdf' as const,
  warnings: [],
  fields: 1,
  cached: false,
  ms: 10,
  withoutAi,
});

const preview = (importResult?: ReturnType<typeof imported>) =>
  render(
    <RegistryProvider
      initialValues={[
        [startThemeAtom, START_THEMES[0] ?? 'elegant'],
        [startResumeAtom, { basics: { name: 'Ada' } }],
        ...(importResult ? [[startImportAtom, importResult] as const] : []),
      ]}
    >
      <Preview />
    </RegistryProvider>
  );

describe('the preview after an import', () => {
  // jsdom has no ResizeObserver; the preview frame watches its width.
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    );
    vi.stubGlobal(
      'fetch',
      async () =>
        new Response('<p>preview</p>', {
          headers: { 'content-type': 'text/html' },
        })
    );
    window.localStorage.clear();
    track.mockClear();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    clearStartDraft();
  });

  it('asks nothing when the resume was written, not imported', () => {
    preview();
    expect(screen.queryByText('Did we read your resume right?')).toBeNull();
  });

  it('asks whether the import read the resume right, by reader', () => {
    preview(imported(true));
    expect(screen.getByText('Did we read your resume right?')).toBeVisible();
    expect(track).toHaveBeenCalledWith(
      'feedback_card',
      expect.objectContaining({
        action: 'shown',
        question: 'start-import-rules',
        area: 'start',
      })
    );
  });
});
