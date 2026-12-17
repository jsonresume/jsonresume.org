import { useAtomValue } from '@effect/atom-react';
import resume from '@jsonresume/sample-data/complete-resume.json';
import { Button, Callout, EmptyState, Stack, Text } from '@jsonresume/ui';
import { accountAtom, useRecheckAccountOnReturn } from '@repo/api-client';
import { trackLeaving } from '@repo/posthog/browser';
import { AsyncResult } from 'effect/reactivity';
import { editorEvent } from './events';
import { serialize } from './state';

const EXAMPLE = serialize(resume);

/** The example as it came: a preview, never saved as someone's resume. */
export const isUntouchedExample = (draft: unknown) =>
  draft !== null && serialize(draft) === EXAMPLE;

/** What Start blank opens. */
export const blankResume = () => ({ basics: { name: '' } });
const BLANK = serialize(blankResume());

/** Blank or the example, as chosen: nothing of theirs to lose yet. */
export const isUntouchedStart = (draft: unknown) =>
  isUntouchedExample(draft) || serialize(draft) === BLANK;

/** Where a resume is read from a file or pasted text (/start), coming back here to save. */
export const IMPORT_PATH = '/start';

/**
 * No resume yet: bring one in (a PDF, Word file, LinkedIn export or pasted
 * text, read on /start and saved here), start blank, or from a complete
 * example to edit. Of new accounts that started blank or from the example,
 * a third left without saving (14 days to 2026-11-18).
 */
export function Start({ onStart }: { onStart: (resume: unknown) => void }) {
  // Which way in (editor_start_chosen): new accounts with no resume left
  // the editor after a median 11 seconds, 10 of 61 saving (14 days to
  // 2026-12-09), and nothing said whether any of the three was tried.
  const chose = (choice: 'blank' | 'example') => {
    editorEvent('editor_start_chosen', { choice, arrival: arrival() });
  };
  return (
    <EmptyState
      title="Start your resume"
      action={
        <Stack direction="row" wrap gap={3} justify="center">
          <Button asChild variant="primary">
            <a
              href={IMPORT_PATH}
              onClick={() =>
                trackLeaving('editor_start_chosen', {
                  choice: 'import',
                  arrival: arrival(),
                })
              }
            >
              Import your resume
            </a>
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              chose('blank');
              onStart(blankResume());
            }}
          >
            Start blank
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              chose('example');
              onStart(resume);
            }}
          >
            Start from an example
          </Button>
        </Stack>
      }
    >
      Have one already? Import a PDF, a Word file or your LinkedIn profile and
      check what we read. Or fill the form yourself: every section is optional,
      and the example shows what goes where.
    </EmptyState>
  );
}

/**
 * How the editor was reached with no resume yet: straight after signing up
 * (?welcome=1), or from the email confirmation link (?verified=1).
 */
export const arrival = (): 'welcome' | 'verified' | null => {
  if (typeof window === 'undefined') return null;
  const query = new URLSearchParams(window.location.search);
  if (query.get('verified') === '1') return 'verified';
  return query.get('welcome') === '1' ? 'welcome' : null;
};

/**
 * What this page is for, on arrival. Saying "we sent you a link" first sent
 * people to their inbox: of 30 email sign-ups landing here with no resume
 * (4 weeks to 2026-12-09), 23 confirmed their email but only 7 ever made a
 * resume. So the resume comes first, and the link can wait.
 */
Start.Welcome = function Welcome({ username }: { username: string }) {
  const account = useAtomValue(accountAtom);
  const unconfirmed =
    AsyncResult.isSuccess(account) &&
    account.value.email !== null &&
    !account.value.emailVerified &&
    account.value.github === null;
  useRecheckAccountOnReturn(unconfirmed);
  if (arrival() === 'verified')
    return (
      <Callout tone="success" title="Email confirmed">
        {`Now make your resume: it goes live at jsonresume.org/@${username} as soon as you save it.`}
      </Callout>
    );
  return (
    <Callout tone="brand" title="Welcome to JSON Resume">
      {unconfirmed
        ? `Make your resume first: it takes about five minutes. It goes live at jsonresume.org/@${username} once you also confirm your email, and the link we sent can wait until you’re done.`
        : `Make your resume here and it goes live at jsonresume.org/@${username}.`}
    </Callout>
  );
};

/** Bring back a draft kept in this browser, or let it go. */
Start.Restore = function Restore({
  at,
  onRestore,
  onDiscard,
}: {
  at: number;
  onRestore: () => void;
  onDiscard: () => void;
}) {
  return (
    <Stack direction="row" wrap align="center" gap={3}>
      <Text as="span" size="sm">
        From {new Date(at).toLocaleString()}, in this browser.
      </Text>
      <Button size="sm" variant="secondary" onClick={onRestore}>
        Restore them
      </Button>
      <Button size="sm" variant="ghost" onClick={onDiscard}>
        Discard
      </Button>
    </Stack>
  );
};

/** Saving to the gist needs GitHub's gist permission, asked for once. */
export function AllowGist() {
  return (
    <Callout tone="warning" title="Allow saving to your gist">
      <Stack direction="row" wrap align="center" gap={3}>
        <Text as="span" size="sm">
          Your page reads your GitHub gist, so saves go there. GitHub needs to
          let JSON Resume update your gists; it only ever writes resume.json.
        </Text>
        <Button asChild size="sm" variant="secondary">
          <a href="/api/auth/github?intent=link&next=/dashboard/editor">
            Allow on GitHub
          </a>
        </Button>
      </Stack>
    </Callout>
  );
}
