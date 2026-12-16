import { Atom } from 'effect/reactivity';
import { editorEvent } from './events';
import { isUntouchedStart } from './Start';
import { dirtyAtom, draftAtom } from './state';

/**
 * Changes someone would lose by leaving: not a blank or example start
 * they haven't touched.
 */
export const unsavedWorkAtom = Atom.make(
  (get) => get(dirtyAtom) && !isUntouchedStart(get(draftAtom))
);

/**
 * Asked when someone with unsaved changes follows a link to another page
 * of the app, which the browser's own leave warning doesn't cover: of 52
 * sessions that changed a resume and never saved it (21 days to
 * 2026-12-16, /start drafts aside), 22 went to another dashboard page
 * and 8 of those came back to the editor. True to leave. The backup keeps
 * the edits either way, and the editor offers them back on return.
 */
export const confirmLeave = (to: string): boolean => {
  const leave = window.confirm(
    'You have unsaved changes. Leave without saving? This browser keeps them, and the editor offers them back when you return.'
  );
  editorEvent('editor_leave_prompt', {
    leave,
    to: to.replace(/\/@[^/]+/, '/@user'),
  });
  return leave;
};
