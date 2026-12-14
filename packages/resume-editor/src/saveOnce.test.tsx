import { RegistryProvider, useAtomSet } from '@effect/atom-react';
import { act, render, waitFor } from '@testing-library/react';
import { AsyncResult } from 'effect/reactivity';
import { beforeEach, expect, it, vi } from 'vitest';
import { writeStartDraft } from './start/draft';
import { draftAtom, editorResumeAtom } from './state';
import { useEditorSession } from './useEditorSession';

const saves = vi.hoisted(() => ({ count: 0 }));
vi.mock('@repo/posthog/browser', () => ({ track: () => undefined }));
vi.mock('@repo/api-client', async (importOriginal) => {
  const { Atom } = await import('effect/reactivity');
  const { Effect } = await import('effect');
  const real = await importOriginal<Record<string, unknown>>();
  return {
    ...real,
    saveResumeAtom: Atom.fn(() => {
      saves.count += 1;
      return Effect.sleep('20 millis').pipe(Effect.as({}));
    }),
  };
});

beforeEach(() => {
  saves.count = 0;
  localStorage.clear();
});

let session: ReturnType<typeof useEditorSession> | undefined;
let edit: (resume: unknown) => void = () => undefined;
function Session() {
  session = useEditorSession('ada');
  edit = useAtomSet(draftAtom);
  return null;
}

it('sends one save when Save and ⌘S come together', async () => {
  render(
    <RegistryProvider
      initialValues={[
        [
          editorResumeAtom,
          AsyncResult.success({
            resume: { basics: { name: 'Ada' } },
            source: 'gist',
            github: { login: 'ada', avatarUrl: null },
            gistWrite: true,
          }),
        ],
      ]}
    >
      <Session />
    </RegistryProvider>
  );
  act(() => edit({ basics: { name: 'Ada Lovelace' } }));
  await act(async () => {
    const first = session?.onSave();
    const second = session?.onSave();
    await Promise.all([first, second]);
  });
  expect(saves.count).toBe(1);
  expect(session?.notice?.tone).toBe('success');
});

const signedIn = (resume: unknown) =>
  render(
    <RegistryProvider
      initialValues={[
        [
          editorResumeAtom,
          AsyncResult.success({
            resume,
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

it('saves a /start draft into an empty account, even without ?start=1', async () => {
  writeStartDraft({ basics: { name: 'Grace' }, work: [{ name: 'Navy' }] });
  await act(async () => {
    signedIn(null);
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
  await waitFor(() => expect(session?.notice?.tone).toBe('success'));
  expect(saves.count).toBe(1);
  expect(localStorage.getItem('jr-start-draft')).toBeNull();
});

it('leaves a /start draft alone over a saved resume without ?start=1', async () => {
  writeStartDraft({ basics: { name: 'Grace' } });
  await act(async () => {
    signedIn({ basics: { name: 'Ada' } });
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
  expect(saves.count).toBe(0);
  expect(session?.notice).toBeUndefined();
});
