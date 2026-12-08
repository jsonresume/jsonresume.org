import {
  Button,
  Callout,
  GithubIcon,
  Stack,
  Text,
  useSettledValue,
} from '@jsonresume/ui';
import { usernameCheckAtom, useIsClient } from '@repo/api-client';
import { useAtomValue } from '@effect/atom-react';
import { account } from '@repo/content/pages';
import { trackLeaving } from '@repo/posthog/browser';
import { AsyncResult } from 'effect/reactivity';
import type { FormHTMLAttributes, ReactNode } from 'react';

const USERNAME = /^[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){0,38}$/;
export const isUsername = (name: string) => USERNAME.test(name);

/**
 * A valid name close to what was typed ("jane.doe" → "jane-doe"), or
 * undefined. Refused names were resubmitted up to 13 times in a session
 * with only the rule to go on.
 */
export const suggestUsername = (typed: string) => {
  const name = typed
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 39)
    .replace(/^-+|-+$/g, '');
  return isUsername(name) ? name : undefined;
};

/** The rule, with a name that would work when there is one. */
const invalidMessage = (typed: string | undefined) => {
  const suggestion = typed === undefined ? undefined : suggestUsername(typed);
  return suggestion
    ? account.username.invalidTry(suggestion)
    : account.username.invalid;
};

/** Only paths on this site: ?next= must not send people elsewhere. */
export const safeNext = (next: string | undefined, fallback: string) =>
  next &&
  next.startsWith('/') &&
  !next.startsWith('//') &&
  !next.startsWith('/\\')
    ? next
    : fallback;

/**
 * ?next= for a link. The auth pages are prerendered without it and hydration
 * keeps the prerendered href, so it is added once the page runs.
 */
export function useNext(next: string | undefined) {
  return useIsClient() ? next : undefined;
}

/** A path, carrying ?next= along. */
export function useNextHref(path: string, next: string | undefined) {
  const kept = useNext(next);
  return kept ? `${path}?next=${encodeURIComponent(kept)}` : path;
}

export function GithubButton({
  label,
  next,
  intent = 'signin',
}: {
  label: string;
  next?: string;
  intent?: 'signin' | 'link';
}) {
  const kept = useNext(next);
  const query = new URLSearchParams({
    intent,
    ...(kept ? { next: kept } : {}),
  });
  return (
    <Button asChild variant="ink" fullWidth>
      <a
        href={`/api/auth/github?${query}`}
        onClick={() =>
          trackLeaving('github_auth_started', {
            intent,
            from_start: kept?.includes('start=1') ?? false,
          })
        }
      >
        <GithubIcon />
        {label}
      </a>
    </Button>
  );
}

/** A form with its fields stacked. */
/**
 * Every account form. POST, so that a form the browser sends itself (before
 * the page hydrates, or without scripts) never puts its fields, a password
 * among them, in the address, the history and the server's logs.
 */
export const Form = (props: FormHTMLAttributes<HTMLFormElement>) => (
  <Stack asChild gap={4}>
    <form method="post" {...props} />
  </Stack>
);

/** A form's submit button: off until the page has hydrated (see Form). */
export function SubmitButton({
  busy,
  children,
}: {
  busy: boolean;
  children: ReactNode;
}) {
  const ready = useIsClient();
  return (
    <Button type="submit" variant="primary" fullWidth disabled={busy || !ready}>
      {children}
    </Button>
  );
}

export function ErrorNote({ message }: { message: string | undefined }) {
  return message ? (
    <Callout tone="danger" role="alert">
      {message}
    </Callout>
  ) : null;
}

/** The message for an error tag, from the account copy. */
export const errorMessage = (tag: string | undefined) =>
  tag === undefined
    ? undefined
    : account.errors[tag] ?? account.errors['default'];

const refusals: Record<string, string> = {
  invalid: account.username.invalid,
  reserved: account.username.reserved,
  taken: account.username.taken,
  github: account.username.github,
};

/** The message for a refused username, or for any other error tag. */
export const refusalMessage = (
  reason: string | undefined,
  tag: string | undefined,
  typed?: string
) =>
  reason === 'invalid'
    ? invalidMessage(typed)
    : (reason && refusals[reason]) || errorMessage(tag);

const Status = ({
  tone,
  children,
}: {
  tone: 'muted' | 'success' | 'danger';
  children: string;
}) => (
  <Text as="span" size="xs" tone={tone}>
    {children}
  </Text>
);

function Check({ name }: { name: string }) {
  const result = useAtomValue(usernameCheckAtom(name));
  const copy = account.username;
  if (AsyncResult.isInitial(result) || AsyncResult.isWaiting(result)) {
    return <Status tone="muted">{copy.checking}</Status>;
  }
  if (AsyncResult.isFailure(result))
    return <Status tone="muted">{account.errors['GithubUnreachable']}</Status>;
  const check = result.value;
  if (check.available)
    return <Status tone="success">{copy.available(name)}</Status>;
  return <Status tone="danger">{refusals[check.reason ?? 'taken']}</Status>;
}

/**
 * Whether a username can be had, as the person types: format first, then
 * the server (taken, reserved, or a GitHub user's), once typing settles.
 */
export function UsernameStatus({ name }: { name: string }) {
  const settled = useSettledValue(name, 350);
  const isClient = useIsClient();
  if (name === '') return null;
  if (!isUsername(name))
    return <Status tone="danger">{invalidMessage(name)}</Status>;
  if (!isClient || settled !== name)
    return <Status tone="muted">{account.username.checking}</Status>;
  return <Check name={settled} />;
}
