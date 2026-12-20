import { Button, Checkbox, Text, Textarea } from '@jsonresume/ui';
import { useSignedInHint } from '@repo/api-client';
import { useEffect, useRef, useState } from 'react';
import * as s from './card.css';

/**
 * The optional second step: a comment, and, signed in, leave to reply to it
 * by email (off unless ticked; only the team reads it, by hand).
 */
export function CommentStep({
  prompt,
  busy,
  failed = false,
  focus = true,
  onSend,
  onSkip,
}: {
  prompt: string;
  busy: boolean;
  /** The last send failed: say so, and keep what they wrote. */
  failed?: boolean;
  /** Focus the box at once (the card); not in a page's flow. */
  focus?: boolean;
  onSend: (comment: string, reply: boolean) => void;
  onSkip: () => void;
}) {
  const signedIn = useSignedInHint();
  const [comment, setComment] = useState('');
  const [reply, setReply] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (focus) box.current?.focus();
  }, [focus]);
  const text = comment.trim();
  return (
    <form
      className={s.more}
      onSubmit={(event) => {
        event.preventDefault();
        if (text) onSend(text, signedIn && reply);
      }}
    >
      <Textarea
        ref={box}
        rows={3}
        maxLength={2000}
        value={comment}
        aria-label={`${prompt} (optional)`}
        placeholder="Optional"
        onChange={(event) => setComment(event.target.value)}
      />
      {signedIn ? (
        <Checkbox
          label="You can email me about this"
          checked={reply}
          onCheckedChange={(checked) => setReply(checked === true)}
        />
      ) : null}
      {failed ? (
        <Text size="sm" tone="danger" role="alert">
          That didn’t send. Try again in a moment.
        </Text>
      ) : null}
      <div className={s.actions}>
        <Button
          type="submit"
          size="sm"
          variant="primary"
          loading={busy}
          disabled={!text}
        >
          Send
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onSkip}>
          No thanks
        </Button>
      </div>
    </form>
  );
}
