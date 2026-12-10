import { useAtomSet } from '@effect/atom-react';
import {
  Badge,
  Button,
  Callout,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  FileDropzone,
  Stack,
} from '@jsonresume/ui';
import type { Account } from '@repo/api';
import { asJsonResume } from '@repo/resume-formats/reactive';
import {
  errorTag,
  keys,
  saveResumeAtom,
  setSourceAtom,
} from '@repo/api-client';
import { account as copy } from '@repo/content/pages';
import { track } from '@repo/posthog/browser';
import { Exit } from 'effect';
import { useState } from 'react';

const InUse = ({ when }: { when: boolean }) =>
  when ? <Badge tone="success">In use</Badge> : null;

/**
 * The copy saved on jsonresume.org: upload one, or switch the page to it.
 * A page reading a gist with no copy here can switch too: the gist's
 * resume is copied (224 GitHub accounts had no way to but uploading it).
 */
export function StoredCard({ account }: { account: Account }) {
  const save = useAtomSet(saveResumeAtom, { mode: 'promiseExit' });
  const setSource = useAtomSet(setSourceAtom, { mode: 'promiseExit' });
  const [message, setMessage] = useState<{
    tone: 'success' | 'danger';
    text: string;
  }>();

  const upload = async ([file]: File[]) => {
    if (!file) return;
    let resume: unknown;
    try {
      // A Reactive Resume export is saved as the JSON Resume it means.
      resume = asJsonResume(JSON.parse(await file.text()));
    } catch {
      return setMessage({
        tone: 'danger',
        text: `${file.name} isn’t valid JSON.`,
      });
    }
    const tag = errorTag(
      await save({ payload: { resume }, reactivityKeys: keys.account })
    );
    setMessage(
      tag === undefined
        ? {
            tone: 'success',
            text: `Saved ${file.name}. Your page now shows it.`,
          }
        : {
            tone: 'danger',
            text: copy.errors[tag] ?? copy.errors['default'] ?? '',
          }
    );
  };

  const switchHere = async () => {
    const copied = !account.hasStoredResume;
    const exit = await setSource({
      payload: { source: 'stored' },
      reactivityKeys: keys.account,
    });
    const ok = Exit.isSuccess(exit);
    track('resume_source_changed', { to: 'stored', copied, ok });
    if (!ok)
      return setMessage({
        tone: 'danger',
        text: copied
          ? 'Your gist has no resume we can copy. Upload resume.json instead.'
          : copy.errors['default'] ?? '',
      });
    if (copied)
      setMessage({
        tone: 'success',
        text: 'Copied your resume from the gist. Your page shows the copy here now, and the editor saves here. The gist is left as it is: delete it on GitHub, or take out what you don’t want public.',
      });
  };

  return (
    <Card id="saved-here">
      <CardHeader>
        <CardTitle level={2}>
          Saved here{' '}
          <InUse
            when={account.source === 'stored' && account.hasStoredResume}
          />
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Stack gap={4} align="stretch">
          {message ? (
            <Callout tone={message.tone}>{message.text}</Callout>
          ) : null}
          <FileDropzone
            accept=".json,application/json"
            onFiles={(files) => void upload(files)}
            title="Upload resume.json"
            hint="Your page shows it straight away. Upload again to update."
          />
          {account.source !== 'stored' ? (
            <Button variant="secondary" onClick={() => void switchHere()}>
              {account.hasStoredResume
                ? 'Use the saved copy'
                : 'Keep a copy here instead of the gist'}
            </Button>
          ) : null}
        </Stack>
      </CardContent>
    </Card>
  );
}
