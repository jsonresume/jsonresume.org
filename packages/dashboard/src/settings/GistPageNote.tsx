import { useAtomSet } from '@effect/atom-react';
import { Button, Callout, Stack, Text } from '@jsonresume/ui';
import { keys, setPrivacyAtom } from '@repo/api-client';
import { account as copy } from '@repo/content/pages';
import { track } from '@repo/posthog/browser';
import { Exit } from 'effect';
import { useState } from 'react';

/**
 * Before deleting an account whose page shows a public gist: deleting
 * leaves the page up (and makes a private one public again), so it offers
 * to keep the page private instead. In the 30 days to 2026-12-08, 13 of 19
 * deletions came minutes after a GitHub sign-up, several from people who
 * had just found their own page on Google; 2 of 3 of those pages stayed up.
 */
export function GistPageNote({ pagePrivate }: { pagePrivate: boolean }) {
  const set = useAtomSet(setPrivacyAtom, { mode: 'promiseExit' });
  const [state, setState] = useState<'offer' | 'busy' | 'done' | 'failed'>(
    'offer'
  );
  if (state === 'done')
    return <Callout tone="success">{copy.settings.keptPrivate}</Callout>;
  if (pagePrivate)
    return <Callout tone="warning">{copy.settings.gistGoesPublic}</Callout>;
  const keepPrivate = async () => {
    setState('busy');
    const exit = await set({
      payload: { pagePrivate: true },
      reactivityKeys: keys.account,
    });
    const ok = Exit.isSuccess(exit);
    setState(ok ? 'done' : 'failed');
    if (ok) track('account_delete_avoided', { action: 'page_private' });
  };
  return (
    <Callout tone="warning">
      <Stack gap={3} align="start">
        <Text as="span" size="sm">
          {copy.settings.gistStaysUp}
        </Text>
        {state === 'failed' ? (
          <Text as="span" size="sm" tone="danger">
            {copy.settings.keepPrivateFailed}
          </Text>
        ) : null}
        <Button
          size="sm"
          variant="primary"
          loading={state === 'busy'}
          onClick={() => void keepPrivate()}
        >
          {copy.settings.keepPrivateInstead}
        </Button>
      </Stack>
    </Callout>
  );
}
