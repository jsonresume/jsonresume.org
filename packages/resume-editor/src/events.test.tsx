import { RegistryProvider, useAtomSet } from '@effect/atom-react';
import { act, render } from '@testing-library/react';
import { AsyncResult } from 'effect/reactivity';
import { beforeEach, expect, it, vi } from 'vitest';
import { draftAtom, editorResumeAtom } from './state';
import { useEditorSession } from './useEditorSession';

const track = vi.fn();
vi.mock('@repo/posthog/browser', () => ({
  track: (...args: unknown[]) => track(...args),
}));
beforeEach(() => track.mockClear());

let edit: (resume: unknown) => void = () => undefined;
function Session() {
  useEditorSession('ada');
  edit = useAtomSet(draftAtom);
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
    source: 'stored',
  });
  act(() => edit({ basics: { name: 'Ada Lovelace' } }));
  act(() => edit({ basics: { name: 'Ada King' } }));
  expect(
    track.mock.calls.filter(([event]) => event === 'editor_edited')
  ).toEqual([['editor_edited', { hadResume: true }]]);
});
