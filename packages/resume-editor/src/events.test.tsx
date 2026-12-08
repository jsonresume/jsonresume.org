import { RegistryProvider, useAtomSet, useAtomValue } from '@effect/atom-react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { AsyncResult } from 'effect/reactivity';
import { beforeEach, expect, it, vi } from 'vitest';
import { startOpening, writeStartDraft } from './start/draft';
import { draftAtom, editorResumeAtom } from './state';
import { ThemeSelect } from './Toolbar';
import { useEditorSession } from './useEditorSession';

const track = vi.fn();
vi.mock('@repo/posthog/browser', () => ({
  track: (...args: unknown[]) => track(...args),
}));
beforeEach(() => track.mockClear());

let edit: (resume: unknown) => void = () => undefined;
let opened: unknown;
function Session() {
  useEditorSession('ada');
  edit = useAtomSet(draftAtom);
  opened = useAtomValue(draftAtom);
  return null;
}

it('tracks opening the editor, then the first change only', () => {
  render(
    <RegistryProvider
      initialValues={[
        [
          editorResumeAtom,
          AsyncResult.success({
            resume: { basics: { name: 'Ada' } },
            source: 'stored',
            github: null,
            gistWrite: false,
          }),
        ],
      ]}
    >
      <Session />
    </RegistryProvider>
  );
  expect(track).toHaveBeenCalledWith('editor_opened', {
    hadResume: true,
    fromStart: false,
    startDraft: false,
    source: 'stored',
  });
  act(() => edit({ basics: { name: 'Ada Lovelace' } }));
  act(() => edit({ basics: { name: 'Ada King' } }));
  expect(
    track.mock.calls.filter(([event]) => event === 'editor_edited')
  ).toEqual([['editor_edited', { hadResume: true }]]);
});

it('opens a resume made on /start in an empty account, unsaved', () => {
  writeStartDraft({ basics: { name: 'Grace' }, work: [] });
  render(
    <RegistryProvider
      initialValues={[
        [
          editorResumeAtom,
          AsyncResult.success({
            resume: null,
            source: 'gist',
            github: null,
            gistWrite: false,
          }),
        ],
      ]}
    >
      <Session />
    </RegistryProvider>
  );
  expect(opened).toEqual({ basics: { name: 'Grace' }, work: [] });
  expect(track).toHaveBeenCalledWith('editor_opened', {
    hadResume: false,
    fromStart: false,
    startDraft: true,
    source: 'gist',
  });
  expect(localStorage.getItem('jr-start-draft')).toBeNull();
});

it('chooses how a /start draft opens', () => {
  const draft = { resume: { basics: {} }, at: 0 };
  expect(startOpening(true, false, draft)?.mode).toBe('save');
  expect(startOpening(true, true, draft)?.mode).toBe('review');
  expect(startOpening(false, false, draft)?.mode).toBe('found');
  expect(startOpening(false, true, draft)).toBeUndefined();
  expect(startOpening(true, false, undefined)).toBeUndefined();
});

it('tracks each theme picked in the editor', () => {
  render(
    <RegistryProvider>
      <ThemeSelect />
    </RegistryProvider>
  );
  fireEvent.change(screen.getByRole('combobox', { name: 'Theme' }), {
    target: { value: 'kendall' },
  });
  expect(track).toHaveBeenCalledWith('editor_theme_changed', {
    theme: 'kendall',
  });
});
