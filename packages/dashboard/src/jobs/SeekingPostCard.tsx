import { useAtomValue } from '@effect/atom-react';
import {
  Button,
  Card,
  CopyButton,
  Field,
  Heading,
  Stack,
  Text,
  Textarea,
} from '@jsonresume/ui';
import type { SeekingPost } from '@repo/api';
import { mySeekingPostAtom } from '@repo/api-client';
import { AsyncResult } from 'effect/reactivity';
import { useEffect, useState } from 'react';
import { jobsEvent } from './labels';

const MONTHS =
  'January February March April May June July August September October November December'.split(
    ' '
  );
const monthName = (m: string) =>
  `${MONTHS[Number(m.slice(5, 7)) - 1] ?? ''} ${m.slice(0, 4)}`;

const gapLabels: Record<SeekingPost['gaps'][number], string> = {
  location: 'where you are',
  remote: 'whether you’d work remotely',
  relocate: 'whether you’d relocate',
  technologies: 'your technologies',
  email: 'an email address',
};

/** "a, b and c". */
const list = (items: ReadonlyArray<string>) =>
  items.length < 2
    ? items.join('')
    : `${items.slice(0, -1).join(', ')} and ${items.at(-1) ?? ''}`;

/**
 * The user's post for Hacker News "Who wants to be hired?", in the
 * thread's format, from their resume and preferences: edit it, copy it,
 * open the thread. Nothing is posted for them. Hidden when it can't load:
 * the jobs above don't need it.
 */
export function SeekingPostCard() {
  const result = useAtomValue(mySeekingPostAtom);
  const post = AsyncResult.isSuccess(result) ? result.value : undefined;
  const [text, setText] = useState<string | null>(null);
  // New on 2026-12-06: whether people use it, and how much they must fill in.
  useEffect(() => {
    if (post) jobsEvent('seeking_post_shown', { gaps: post.gaps.length });
    // Once when it appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post !== undefined]);
  if (!post) return null;
  const value = text ?? post.text;
  const edited = text !== null && text !== post.text;
  return (
    <Card tone="raised">
      <Stack gap={3}>
        <Heading level={2} size="subsection">
          Your post for “Who wants to be hired?”
        </Heading>
        <Text size="sm" tone="muted">
          On the first weekday of each month, Hacker News opens a thread for
          people looking for work. Here is your post in its format, from your
          resume, with your page as your résumé. Fill in{' '}
          {list(post.gaps.map((g) => gapLabels[g]))}, then post it yourself.
        </Text>
        <Field label="Your post">
          <Textarea
            rows={12}
            value={value}
            onChange={(e) => setText(e.target.value)}
          />
        </Field>
        <Stack direction="row" gap={2} wrap>
          <span
            onClickCapture={() =>
              jobsEvent('seeking_post_copied', {
                gaps: post.gaps.length,
                edited,
              })
            }
          >
            <CopyButton value={value} label="Copy your post" />
          </span>
          {post.thread && (
            <Button asChild variant="secondary">
              <a
                href={post.thread.url}
                rel="noopener"
                onClick={() => jobsEvent('seeking_thread_opened', { edited })}
              >
                Open the {monthName(post.thread.month)} thread
              </a>
            </Button>
          )}
        </Stack>
      </Stack>
    </Card>
  );
}
