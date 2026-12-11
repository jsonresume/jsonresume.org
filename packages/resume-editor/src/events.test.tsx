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
let notice: string | undefined;
function Session() {
  notice = useEditorSession('ada').notice?.text;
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
    fromUpload: false,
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
    fromUpload: false,
  });
  expect(localStorage.getItem('jr-start-draft')).toBeNull();
});

const uploaded = {
  resume: { basics: { name: 'Ada' }, work: [] },
  at: '2026-12-09T10:00:00.000Z',
};
const withUpload = () =>
  render(
    <RegistryProvider
      initialValues={[
        [
          editorResumeAtom,
          AsyncResult.success({
            resume: null,
            source: 'stored',
            github: null,
            gistWrite: false,
            uploaded,
          }),
        ],
      ]}
    >
      <Session />
    </RegistryProvider>
  );

it('opens the resume they uploaded, unsaved, when the account is empty', () => {
  withUpload();
  expect(opened).toEqual(uploaded.resume);
  expect(notice).toBe(
    'The resume you uploaded on December 9 is open, as we read it. Check it, then Save to put it on your page.'
  );
  expect(track).toHaveBeenCalledWith(
    'editor_opened',
    expect.objectContaining({ hadResume: false, fromUpload: true })
  );
});

it('prefers the draft from /start in this browser, which has their changes', () => {
  writeStartDraft({ basics: { name: 'Ada King' } });
  withUpload();
  expect(opened).toEqual({ basics: { name: 'Ada King' } });
  expect(track).toHaveBeenCalledWith(
    'editor_opened',
    expect.objectContaining({ startDraft: true, fromUpload: false })
  );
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
