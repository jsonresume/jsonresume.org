import { useAtomValue } from '@effect/atom-react';
import { Button, Callout, Stack } from '@jsonresume/ui';
import {
  accountAtom,
  apiKeysAtom,
  connectionsAtom,
  currentResumeAtom,
} from '@repo/api-client';
import { track, trackLeaving } from '@repo/posthog/browser';
import { AsyncResult } from 'effect/reactivity';
import { useEffect, useState } from 'react';
import { hasContent } from './GetStarted';

const DISMISSED = 'jsonresume:agent-invite-dismissed';

const wasDismissed = () => {
  try {
    return localStorage.getItem(DISMISSED) === '1';
  } catch {
    return false;
  }
};

const rememberDismissed = () => {
  try {
    localStorage.setItem(DISMISSED, '1');
  } catch {
    // Private windows: it shows again next time, which is fine.
  }
};

/** A page people can read: not waiting on an email link, not private. */
const live = (account: {
  public: boolean;
  pagePrivate: boolean;
  emailVerified: boolean;
  github: unknown;
}) =>
  account.public &&
  !account.pagePrivate &&
  (account.emailVerified || account.github !== null);

/**
 * For an account whose page is live and nothing connected yet: its AI assistant
 * can use it too. In three weeks to 2026-12-09, 59 of 1,286 dashboard
 * sessions reached /mcp (the only pointer was a line in Settings), and new
 * accounts calling tools fell from 10-12 a week to 3-4. Not before the
 * page is live, so it never competes with getting there. Counted when shown
 * (agent_invite_shown) and acted on (agent_invite_clicked: connect or
 * dismiss).
 */
export function AgentInvite() {
  const account = useAtomValue(accountAtom);
  const resume = useAtomValue(currentResumeAtom);
  const connections = useAtomValue(connectionsAtom);
  const apiKeys = useAtomValue(apiKeysAtom);
  const [dismissed, setDismissed] = useState(wasDismissed);
  const show =
    !dismissed &&
    AsyncResult.isSuccess(account) &&
    live(account.value) &&
    AsyncResult.isSuccess(resume) &&
    hasContent(resume.value.resume) &&
    AsyncResult.isSuccess(connections) &&
    connections.value.length === 0 &&
    AsyncResult.isSuccess(apiKeys) &&
    apiKeys.value.length === 0;
  useEffect(() => {
    if (show) track('agent_invite_shown', {});
  }, [show]);
  if (!show) return null;
  return (
    <Callout tone="info" title="Use your resume from ChatGPT, Claude or Cursor">
      <Stack gap={3} align="start">
        <span>
          Connect your AI assistant and ask it to tailor this resume to a job,
          find jobs that fit, or check it against the schema. It asks you to
          allow it first, and you can disconnect it any time in Settings.
        </span>
        <Stack direction="row" wrap gap={2}>
          <Button asChild size="sm" variant="primary">
            <a
              href="/mcp"
              onClick={() =>
                trackLeaving('agent_invite_clicked', { action: 'connect' })
              }
            >
              Connect an assistant
            </a>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              track('agent_invite_clicked', { action: 'dismiss' });
              rememberDismissed();
              setDismissed(true);
            }}
          >
            Not now
          </Button>
        </Stack>
      </Stack>
    </Callout>
  );
}
