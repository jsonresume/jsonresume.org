import { RegistryProvider, useAtomSet, useAtomValue } from '@effect/atom-react';
import {
  Avatar,
  AuthCard,
  Button,
  Field,
  Input,
  Skeleton,
} from '@jsonresume/ui';
import {
  completeGithubAtom,
  errorTag,
  keys,
  pendingGithubAtom,
  useIsClient,
  usernameReason,
} from '@repo/api-client';
import { account } from '@repo/content/pages';
import { proxiedImage } from '@repo/images/url';
import { AsyncResult } from 'effect/reactivity';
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
  SubmitButton,
  UsernameStatus,
  errorMessage,
  refusalMessage,
  safeNext,
} from './shared';
import { NEW_ACCOUNT_HOME } from './SignUpPage';
import { sentUsername, typedUsername } from './typedUsername';

function Choose({
  login,
  avatarUrl,
  next,
}: {
  login: string;
  avatarUrl: string | null;
  next: string | undefined;
}) {
  const copy = account.chooseUsername;
  const complete = useAtomSet(completeGithubAtom, { mode: 'promiseExit' });
  const [name, setName] = useState('');
  // Uncontrolled, so a name typed before the page hydrates survives it.
  const nameInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const typed = sentUsername(nameInput.current?.value ?? '');
    if (typed) setName(typed);
  }, []);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const typed = String(
      new FormData(event.currentTarget).get('username') ?? ''
    );
    setBusy(true);
    const username = sentUsername(typed) || name;
    const exit = await complete({
      payload: { username },
      reactivityKeys: keys.session,
    });
    const tag = errorTag(exit);
    if (tag === undefined)
      return window.location.assign(safeNext(next, NEW_ACCOUNT_HOME));
    setBusy(false);
    setMessage(refusalMessage(usernameReason(exit), tag, username));
  };

  return (
    <AuthCard title={copy.title} description={copy.description(login)}>
      <Avatar
        name={login}
        src={proxiedImage(avatarUrl, 96)}
        size="md"
        shape="circle"
        alt=""
      />
      <ErrorNote message={message} />
      <Form onSubmit={submit}>
        <Field
          label={account.signUp.username}
          hint={
            <>
              {account.signUp.usernameHint(name)} <UsernameStatus name={name} />
            </>
          }
          required
        >
          <Input
            name="username"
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
        <SubmitButton busy={busy}>{copy.submit}</SubmitButton>
      </Form>
    </AuthCard>
  );
}

interface Props {
  restart: ReactNode;
  /** Where to go once the account exists (a path on this site). */
  next?: string | undefined;
}

function Pending({ restart, next }: Props) {
  const result = useAtomValue(pendingGithubAtom);
  if (AsyncResult.isSuccess(result))
    return <Choose {...result.value} next={next} />;
  if (AsyncResult.isFailure(result)) {
    return (
      <AuthCard title={account.chooseUsername.title} footer={restart}>
        <ErrorNote message={errorMessage('NoPendingSignup')} />
      </AuthCard>
    );
  }
  return <Loading />;
}

function Loading() {
  return (
    <AuthCard title={account.chooseUsername.title}>
      <Skeleton height="2.5rem" />
    </AuthCard>
  );
}

/** After GitHub sign-in, when an account here already holds the login. */
export function ChooseUsernamePage(props: Props) {
  const isClient = useIsClient();
  return (
    <RegistryProvider>
      {isClient ? <Pending {...props} /> : <Loading />}
    </RegistryProvider>
  );
}
