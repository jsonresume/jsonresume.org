import { useAtomSet, useAtomValue } from '@effect/atom-react';
import { Button, Callout, Stack } from '@jsonresume/ui';
import { useEffect } from 'react';
import { editorEvent } from './events';
import {
  draftAtom,
  goToFieldAtom,
  modeParamAtom,
  openSectionsAtom,
} from './state';
import { setAt, type Json } from './values';

/** The sections a reader looks to for experience. */
const ENTRIES = ['work', 'volunteer', 'education', 'projects'];

/** Saved with only the basics: no entry in any of those sections. */
export const basicsOnly = (draft: unknown) =>
  typeof draft === 'object' &&
  draft !== null &&
  !Array.isArray(draft) &&
  ENTRIES.every((key) => {
    const entries = (draft as Record<string, unknown>)[key];
    return !Array.isArray(entries) || entries.length === 0;
  });

/**
 * After a save that holds only the basics: on to the first job, in a
 * section that sits below the long Basics panel. Of 100 email accounts 7-35
 * days old on 2026-12-12, 26 had saved their name, title and summary once,
 * a few minutes after signing up, and never added an entry. Counted as
 * editor_next_section (shown, work).
 */
export function NextSection({ saved }: { saved: boolean }) {
  const draft = useAtomValue(draftAtom);
  const setDraft = useAtomSet(draftAtom);
  const setOpen = useAtomSet(openSectionsAtom);
  const setGoTo = useAtomSet(goToFieldAtom);
  const setMode = useAtomSet(modeParamAtom);
  const show = saved && basicsOnly(draft);
  useEffect(() => {
    if (show) editorEvent('editor_next_section', { action: 'shown' });
  }, [show]);
  if (!show) return null;

  const addJob = () => {
    editorEvent('editor_next_section', { action: 'work' });
    setMode(null);
    setDraft((current: Json) => setAt(current ?? {}, ['work'], [{}]));
    setOpen((open) => (open.includes('work') ? open : [...open, 'work']));
    setGoTo('work.0.name');
  };

  return (
    <Callout tone="info" title="Next: where you’ve worked">
      <Stack gap={3} align="start">
        <span>
          Your page has only the basics so far. Add your jobs, with what you did
          in each, and it reads as a resume.
        </span>
        <Button size="sm" variant="primary" onClick={addJob}>
          Add a job
        </Button>
      </Stack>
    </Callout>
  );
}
