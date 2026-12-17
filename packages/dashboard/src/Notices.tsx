import { useAtomSet, useAtomValue } from '@effect/atom-react';
import { Button, Callout, Stack, Text } from '@jsonresume/ui';
import {
  accountAtom,
  resendVerificationAtom,
  useRecheckAccountOnReturn,
} from '@repo/api-client';
import { Exit } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { useRef, useState } from 'react';
import { searchParam } from './session';

/** Links back from email and sign-up land with ?verified= or ?welcome=. */
function Flash() {
  const verified = searchParam('verified');
  if (verified === '1')
    return <Callout tone="success">Email confirmed. Thanks!</Callout>;
  if (verified === 'expired') {
    return (
      <Callout tone="warning">
        That confirmation link has expired or was used. Send a new one below.
      </Callout>
    );
  }
  if (searchParam('welcome') === '1') {
    return (
      <Callout tone="brand" title="Welcome to JSON Resume">
        Views of your page show up here as people read it.
      </Callout>
    );
  }
  return null;
}

/** GitHub stands in for the email: a linked account goes live without it. */
const LINK_GITHUB = '/api/auth/github?intent=link&next=/dashboard/settings';

/** What each answer to "Send the link again" says. */
const RESENT = {
  sent: 'Sent. Check your inbox.',
  later: 'Asked a few times already: try again in an hour.',
  failed: 'It couldn’t be sent just now. Try again in a while.',
  refused: (
    <>
      Our mail service won’t deliver to this address.{' '}
      <a href={LINK_GITHUB}>Link GitHub</a> to go live without it.
    </>
  ),
} as const;

function Resend() {
  const resend = useAtomSet(resendVerificationAtom, { mode: 'promiseExit' });
  const [status, setStatus] = useState<keyof typeof RESENT | null>(null);
  return status ? (
    <Text as="span" size="sm" tone={status === 'sent' ? 'muted' : undefined}>
      {RESENT[status]}
    </Text>
  ) : (
    <Button
      size="sm"
      variant="secondary"
      onClick={() =>
        void resend({}).then((exit) =>
          setStatus(Exit.isSuccess(exit) ? exit.value.status : 'failed')
        )
      }
    >
      Send the link again
    </Button>
  );
}

/** What stands between the account and a live page, with what to do. */
export function Notices() {
  const result = useAtomValue(accountAtom);
  const account = AsyncResult.isSuccess(result) ? result.value : undefined;
  const unverified =
    account !== undefined &&
    account.email !== null &&
    !account.emailVerified &&
    account.github === null;
  useRecheckAccountOnReturn(unverified);
  // Confirmed elsewhere (a phone) while this tab waited: say so here.
  const waited = useRef(false);
  if (unverified) waited.current = true;
  if (!account) return <Flash />;
  return (
    <>
      <Flash />
      {waited.current && !unverified ? (
        <Callout tone="success">
          {account.public && !account.pagePrivate
            ? 'Email confirmed. Your page is live.'
            : 'Email confirmed.'}
        </Callout>
      ) : null}
      {unverified ? (
        <Callout tone="warning" title="Confirm your email to go live">
          <Stack direction="row" wrap align="center" gap={3}>
            <span>
              We sent a link to {account.email}. {account.path} stays private
              until you open it, or <a href={LINK_GITHUB}>link GitHub</a>;
              meanwhile only you, signed in, can see it and download it.
              {account.emailDelivery
                ? ''
                : ' (Email delivery isn’t set up on this server yet.)'}
            </span>
            <Resend />
          </Stack>
        </Callout>
      ) : null}
      {account.public && account.pagePrivate ? (
        <Callout tone="info" title="Your page is private">
          Only you see it, signed in. Anyone else finds nothing there. Change it
          under <a href="/dashboard/settings#privacy">Settings → Privacy</a>.
        </Callout>
      ) : null}
      {!unverified && !account.public ? (
        <Callout tone="info" title="Your page isn’t live yet">
          Write one in the <a href="/dashboard/editor">editor</a>, or bring the
          one you have on the <a href="/dashboard/resume">Resume</a> page: a
          resume.json file or a GitHub gist.
        </Callout>
      ) : null}
    </>
  );
}
