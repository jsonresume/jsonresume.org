import { useAtom, useAtomSet, useAtomValue } from '@effect/atom-react';
import { useShortcut } from '@jsonresume/ui';
import { accountAtom, errorTag, keys, saveResumeAtom } from '@repo/api-client';
import { AsyncResult } from 'effect/reactivity';
import { useEffect, useRef, useState } from 'react';
import { clearBackup, useBackup } from './backup';
import { editorEvent } from './events';
import {
  clearStartDraft,
  readStartDraft,
  startOpening,
  uploadNotice,
} from './start/draft';
import { isUntouchedExample } from './Start';
import {
  dirtyAtom,
  draftAtom,
  editorResumeAtom,
  jsonTextAtom,
  savedAtom,
  serialize,
} from './state';

const saveError = (tag: string) =>
  tag === 'GistPermissionNeeded'
    ? 'GitHub hasn’t let JSON Resume update your gist yet. Allow it above, then save again.'
    : tag === 'GithubUnreachable'
    ? 'GitHub isn’t answering, so your gist wasn’t updated. Try again in a minute.'
    : 'That didn’t save. Check your connection and try again.';

export interface Notice {
  tone: 'success' | 'danger' | 'info';
  text: string;
  /** The first save put the page live: show its link, not just the text. */
  live?: boolean;
}

/**
 * The editor's life: the first load becomes the draft, unsaved edits are
 * backed up in the browser and guarded on leaving, and Save (or ⌘/Ctrl+S)
 * stores the draft as the copy the page shows.
 */
export function useEditorSession(username: string) {
  const loaded = useAtomValue(editorResumeAtom);
  const [draft, setDraft] = useAtom(draftAtom);
  const setSaved = useAtomSet(savedAtom);
  const setText = useAtomSet(jsonTextAtom);
  const dirty = useAtomValue(dirtyAtom);
  const save = useAtomSet(saveResumeAtom, { mode: 'promiseExit' });
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice>();
  const ready = AsyncResult.isSuccess(loaded);
  // An email account's page stays private until the address is confirmed.
  const account = useAtomValue(accountAtom);
  const waitingForEmail =
    AsyncResult.isSuccess(account) &&
    account.value.email !== null &&
    !account.value.emailVerified &&
    account.value.github === null;
  const source = ready ? loaded.value.source : 'stored';
  // Whether the page had a resume before this session's saves.
  const hadResume = useRef<boolean | undefined>(undefined);
  if (ready && hadResume.current === undefined)
    hadResume.current = loaded.value.resume !== null;

  // A resume made on /start before sign-up (startOpening): saved at once
  // into an empty account, opened for review over a saved one, or opened
  // unsaved when the editor was reached some other way.
  const [fromStart, setFromStart] = useState<'save' | 'review'>();
  useEffect(() => {
    if (!AsyncResult.isSuccess(loaded) || draft !== null) return;
    const saved = loaded.value.resume;
    const url = new URL(window.location.href);
    const asked = url.searchParams.has('start');
    const start = startOpening(asked, saved !== null, readStartDraft());
    const upload = start || saved !== null ? null : loaded.value.uploaded;
    const opening = start ? start.resume : upload ? upload.resume : saved;
    setDraft(opening);
    setSaved(serialize(saved));
    setText(serialize(opening));
    editorEvent('editor_opened', {
      hadResume: saved !== null,
      fromStart: start !== undefined && start.mode !== 'found',
      // Opened a /start draft without ?start=1: how often that happens.
      startDraft: start?.mode === 'found',
      source: loaded.value.source,
      fromUpload: !!upload,
    });
    if (upload) setNotice({ tone: 'info', text: uploadNotice(upload.at) });
    if (!start) return;
    clearStartDraft();
    if (asked) {
      url.searchParams.delete('start');
      window.history.replaceState(window.history.state, '', url);
    }
    if (start.mode === 'save') return setFromStart('save');
    setNotice({
      tone: 'info',
      text:
        start.mode === 'found'
          ? 'The resume you made before signing up is open. Save it to put it on your page.'
          : 'The resume you made is open. Save it to replace the one your page shows now.',
    });
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  useBackup(username, draft, dirty);
  // The first change this visit: whether people who open it start editing
  // (not the resume from /start, which arrives unsaved and saves itself).
  const edited = useRef(false);
  useEffect(() => {
    if (!dirty || edited.current || fromStart === 'save') return;
    edited.current = true;
    editorEvent('editor_edited', { hadResume: hadResume.current ?? false });
  }, [dirty]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) =>
      dirty ? e.preventDefault() : undefined;
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // The example isn't anyone's resume: it saves once something is changed.
  const example = isUntouchedExample(draft);
  // One save at a time: `saving` only changes on the next render, so Save
  // and ⌘S together (or a /start draft saving itself) sent two, and GitHub
  // refused one of two writes to the same gist (2026-12-11).
  const inFlight = useRef(false);
  const onSave = async () => {
    if (!dirty || inFlight.current || !ready || example) return;
    inFlight.current = true;
    setSaving(true);
    const exit = await save({
      payload: { resume: draft },
      reactivityKeys: keys.account,
    });
    inFlight.current = false;
    setSaving(false);
    const tag = errorTag(exit);
    if (tag !== undefined) {
      editorEvent('editor_save_failed', { reason: tag });
      return setNotice({ tone: 'danger', text: saveError(tag) });
    }
    setSaved(serialize(draft));
    clearBackup(username);
    const first = hadResume.current === false;
    editorEvent('editor_saved', { first, source });
    hadResume.current = true;
    setNotice({
      live: first && !waitingForEmail,
      tone: 'success',
      text: waitingForEmail
        ? 'Saved. Your page goes live once you confirm your email (we sent you a link); until then only you can see it.'
        : source === 'gist'
        ? 'Saved to your gist. Your page shows it now.'
        : 'Saved. Your page shows it now.',
    });
  };
  useEffect(() => {
    if (fromStart !== 'save' || !dirty) return;
    setFromStart(undefined);
    void onSave();
  }, [fromStart, dirty]); // eslint-disable-line react-hooks/exhaustive-deps

  useShortcut('mod+s', (e) => {
    e.preventDefault();
    void onSave();
  });

  /** Replace the draft (start, restore), keeping the JSON view in step. */
  const replace = (resume: unknown) => {
    setDraft(resume);
    setText(serialize(resume));
  };

  /** Where saves go: their gist (and whether GitHub allows it), or the copy here. */
  const target = ready
    ? {
        source: loaded.value.source,
        github: loaded.value.github,
        gistWrite: loaded.value.gistWrite,
      }
    : { source: 'stored' as const, github: null, gistWrite: false };

  return {
    ready,
    loadedResume: ready ? loaded.value.resume : null,
    target,
    saving,
    notice,
    example,
    onSave,
    replace,
  };
}
