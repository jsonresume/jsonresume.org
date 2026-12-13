import { RegistryProvider, useAtomSet } from '@effect/atom-react';
import { AuthCard, Button, Divider, Field, Input, Text } from '@jsonresume/ui';
import {
  errorTag,
  keys,
  signInAtom,
  signInHint,
  useIsClient,
} from '@repo/api-client';
import { account } from '@repo/content/pages';
import { track, trackLeaving } from '@repo/posthog/browser';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { carryEmail } from './carriedEmail';
import { ResetOffer } from './ResetOffer';
import {
  ErrorNote,
  Form,
  GithubButton,
  SubmitButton,
  errorMessage,
  safeNext,
} from './shared';

export interface SignInPageProps {
  /** Where to go once signed in (a path on this site). */
  next?: string | undefined;
  /** An ?error= from a GitHub sign-in that came back. */
  error?: string | undefined;
  /** The link to the sign-up page, rendered by the app's router. */
  signUpLink: ReactNode;
  /** The link to the forgotten-password page. */
  forgotLink?: ReactNode;
  /** The sign-up page's address, for "Create an account with …". */
  signUpHref?: string;
}

function SignInForm({
  next,
  error,
  signUpLink,
  forgotLink,
  signUpHref,
}: SignInPageProps) {
  const copy = account.signIn;
  const signIn = useAtomSet(signInAtom, { mode: 'promiseExit' });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();
  // An email with no account: offer to make one with it. In 14 days to
  // 2026-12-05, 6 sessions were told "no account" 13 times; 4 retried or
  // went round the forgot-password page, and 1 signed up.
  const [unknownEmail, setUnknownEmail] = useState<string>();
  // A wrong password: offer the reset link for that email (ResetOffer).
  const [knownEmail, setKnownEmail] = useState<string>();
  // The confirm link opened where they aren't signed in (another device):
  // the dashboard sends them here with it as next.
  const confirmed = /[?&]verified=1\b/.test(next ?? '');
  // An email's link for an account that only signs in with GitHub.
  const viaGithub = /[?&]via=github\b/.test(next ?? '');
  // The page is prerendered without ?error=: show it once hydrated, so the
  // first render matches that HTML.
  const githubError =
    useIsClient() && error ? account.githubErrors[error] : undefined;
  useEffect(() => {
    if (githubError && error) track('github_sign_in_failed', { reason: error });
  }, [githubError, error]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    const email = String(form.get('email'));
    const exit = await signIn({
      payload: {
        email,
        password: String(form.get('password')),
      },
      reactivityKeys: keys.session,
    });
    const tag = errorTag(exit);
    if (tag === undefined)
      return window.location.assign(safeNext(next, '/dashboard'));
    setBusy(false);
    const hint = signInHint(exit);
    track('sign_in_failed', { reason: hint ?? tag });
    setUnknownEmail(hint === 'no-account' ? email : undefined);
    setKnownEmail(hint === 'password' || hint === 'github' ? email : undefined);
    setMessage((hint && account.signInHints[hint]) || errorMessage(tag));
  };

  return (
    <AuthCard
      title={copy.title}
      description={copy.description}
      footer={
        <>
          {copy.footer.text} {signUpLink}
        </>
      }
    >
      {(confirmed || viaGithub) && !message ? (
        <Text size="sm" role="status">
          {confirmed ? copy.confirmed : copy.viaGithub}
        </Text>
      ) : null}
      <ErrorNote message={message ?? githubError} />
      {knownEmail ? <ResetOffer key={knownEmail} email={knownEmail} /> : null}
      {unknownEmail && signUpHref ? (
        <Button asChild variant="secondary">
          <a
            href={signUpHref}
            onClick={() => {
              carryEmail(unknownEmail);
              trackLeaving('sign_up_from_sign_in', {});
            }}
          >
            {copy.createWith(unknownEmail)}
          </a>
        </Button>
      ) : null}
      <GithubButton label={copy.github} next={next} />
      <Divider label={copy.or} />
      <Form onSubmit={submit}>
        <Field label={copy.email} required>
          <Input name="email" type="email" autoComplete="email" required />
        </Field>
        <Field label={copy.password} required>
          <Input
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </Field>
        <SubmitButton busy={busy}>{copy.submit}</SubmitButton>
        {forgotLink ? (
          <Text as="span" size="xs" tone="muted">
            {forgotLink}
          </Text>
        ) : null}
      </Form>
    </AuthCard>
  );
}

/** Sign in with GitHub, or with email and password. */
export function SignInPage(props: SignInPageProps) {
  return (
    <RegistryProvider>
      <SignInForm {...props} />
    </RegistryProvider>
  );
}
