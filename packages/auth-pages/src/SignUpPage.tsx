import { RegistryProvider, useAtomSet } from '@effect/atom-react';
import { AuthCard, Button, Divider, Field, Input, Text } from '@jsonresume/ui';
import { errorTag, keys, signUpAtom, usernameReason } from '@repo/api-client';
import { track, trackLeaving } from '@repo/posthog/browser';
import { account } from '@repo/content/pages';
import { takeCarriedEmail } from './carriedEmail';
import { startDraftDetails } from './fromStart';
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import {
  ErrorNote,
  Form,
  GithubButton,
  SubmitButton,
  UsernameStatus,
  refusalMessage,
  useNext,
  safeNext,
} from './shared';
import { brokenRule, sentUsername, typedUsername } from './typedUsername';

export interface SignUpPageProps {
  next?: string | undefined;
  signInLink: ReactNode;
}

/** Where a new email account goes after signing up, unless `next` says. */
export const NEW_ACCOUNT_HOME = '/dashboard/editor?welcome=1';

function SignUpForm({ next, signInLink }: SignUpPageProps) {
  // From Save it on /start; after hydration, as the page is prerendered.
  const fromStart = useNext(next)?.includes('start=1') ?? false;
  const copy = account.signUp;
  const signUp = useAtomSet(signUpAtom, { mode: 'promiseExit' });
  const [name, setName] = useState('');
  // Uncontrolled, so a name typed (or filled in) before the page hydrates
  // survives it; picked up here once it has.
  const nameInput = useRef<HTMLInputElement>(null);
  const emailInput = useRef<HTMLInputElement>(null);
  const suggested = useRef<string | undefined>(undefined);
  useEffect(() => {
    const typed = sentUsername(nameInput.current?.value ?? '');
    if (typed) setName(typed);
    // The email a sign-in just found no account for (carriedEmail).
    const carried = takeCarriedEmail();
    if (carried && emailInput.current && !emailInput.current.value)
      emailInput.current.value = carried;
    // From Save it: what the resume just made already says.
    if (!fromStart) return;
    const found = startDraftDetails();
    const fill = (input: HTMLInputElement | null, value?: string) => {
      if (!input || !value || input.value) return false;
      input.value = value;
      return true;
    };
    const username = fill(nameInput.current, found.username);
    if (username) {
      suggested.current = found.username;
      setName(found.username ?? '');
    }
    const email = fill(emailInput.current, found.email);
    if (username || email) track('sign_up_prefilled', { username, email });
  }, [fromStart]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    const username = sentUsername(String(form.get('username') ?? '')) || name;
    const exit = await signUp({
      payload: {
        username,
        email: String(form.get('email')),
        password: String(form.get('password')),
      },
      reactivityKeys: keys.session,
    });
    const tag = errorTag(exit);
    // A new email account has no resume yet: land where one is made (import,
    // blank or example). From the overview, 21 of 22 such accounts in 30
    // days to 2026-11-23 never made one.
    if (tag === undefined) {
      // The server's user_signed_up can't tell where the sign-up began.
      trackLeaving('sign_up_completed', {
        method: 'password',
        from_start: fromStart,
        // Kept the username suggested from their resume, or changed it.
        suggested_kept:
          suggested.current === undefined
            ? null
            : suggested.current === username,
      });
      return window.location.assign(safeNext(next, NEW_ACCOUNT_HOME));
    }
    setBusy(false);
    const reason = usernameReason(exit);
    track('sign_up_failed', {
      reason: reason ?? tag ?? 'default',
      rule: reason === 'invalid' ? brokenRule(username) : null,
    });
    setMessage(refusalMessage(reason, tag, username));
  };

  return (
    <AuthCard
      title={copy.title}
      description={fromStart ? copy.fromStart : copy.description}
      footer={
        <>
          {copy.footer.text} {signInLink}
        </>
      }
    >
      <ErrorNote message={message} />
      <GithubButton label={copy.github} next={next} />
      <Text size="xs" tone="muted">
        {copy.githubNote}
      </Text>
      <Divider label={copy.or} />
      <Form onSubmit={submit}>
        <Field
          label={copy.username}
          hint={<UsernameHint name={name} />}
          required
        >
          <Input
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            ref={nameInput}
            onChange={(e) => {
              const next = typedUsername(e.target.value);
              if (next !== e.target.value) e.target.value = next;
              // "jane-" mid-word is checked, and sent, as "jane".
              setName(sentUsername(next));
            }}
            maxLength={39}
            required
          />
        </Field>
        <Field label={copy.email} hint={copy.emailHint} required>
          <Input
            name="email"
            type="email"
            autoComplete="email"
            ref={emailInput}
            required
          />
        </Field>
        <Field label={copy.password} hint={copy.passwordHint} required>
          <Input
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={10}
            required
          />
        </Field>
        <SubmitButton busy={busy}>{copy.submit}</SubmitButton>
      </Form>
    </AuthCard>
  );
}

function UsernameHint({ name }: { name: string }) {
  return (
    <>
      {account.signUp.usernameHint(name)} <UsernameStatus name={name} />
    </>
  );
}

/** Choose a username, then GitHub or email and password. */
export function SignUpPage(props: SignUpPageProps) {
  return (
    <RegistryProvider>
      <SignUpForm {...props} />
    </RegistryProvider>
  );
}
