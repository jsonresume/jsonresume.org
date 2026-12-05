import { useAtomSet } from '@effect/atom-react';
import { Button, Text } from '@jsonresume/ui';
import { errorTag, forgotPasswordAtom } from '@repo/api-client';
import { account } from '@repo/content/pages';
import { track } from '@repo/posthog/browser';
import { useState } from 'react';
import { errorMessage } from './shared';

/**
 * After a wrong password, the reset link for the email just typed, in one
 * click. People locked out kept guessing (one to the attempt limit) rather
 * than open Forgot your password and type the email again.
 */
export function ResetOffer({ email }: { email: string }) {
  const send = useAtomSet(forgotPasswordAtom, { mode: 'promiseExit' });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string>();

  const sendLink = async () => {
    setBusy(true);
    const exit = await send({ payload: { email } });
    setBusy(false);
    const tag = errorTag(exit);
    track('sign_in_reset_sent', { ok: tag === undefined });
    setNote(
      tag === undefined ? account.forgotPassword.sent(email) : errorMessage(tag)
    );
  };

  return note ? (
    <Text size="sm" role="status">
      {note}
    </Text>
  ) : (
    <Button
      type="button"
      variant="secondary"
      disabled={busy}
      onClick={() => void sendLink()}
    >
      {account.signIn.resetWith}
    </Button>
  );
}
