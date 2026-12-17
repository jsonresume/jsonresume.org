/**
 * Copy for signing up and in. Username rules and what each refusal means
 * follow docs/ACCOUNTS_AND_USERNAMES.md (checked 23 October 2026).
 */

export const signIn = {
  title: 'Sign in',
  description: 'Welcome back. See who reads your resume.',
  github: 'Continue with GitHub',
  or: 'or with email',
  email: 'Email',
  password: 'Password',
  submit: 'Sign in',
  footer: { text: 'New to JSON Resume?', link: 'Create an account' },
  /** After "No account uses that email": the way on, with that email. */
  createWith: (email: string) => `Create an account with ${email}`,
  /** After a wrong password: the reset link for the email typed. */
  resetWith: 'Email me a link to set a new password',
  /**
   * Arriving from the email's confirm link, signed out on this device: most
   * (12 of 19, 30 days to 2026-12-17) on a phone, having signed up elsewhere,
   * where they are still signed in. None signed in here.
   */
  confirmed:
    'Your email is confirmed. If you signed up on another device or browser, go back to it: you’re still signed in there. Or sign in here.',
  /** From an email to an account that only signs in with GitHub. */
  viaGithub: 'Your account signs in with GitHub: use Continue with GitHub.',
};

export const signUp = {
  title: 'Create your account',
  description:
    'Free and open source. Your resume stays plain JSON you can take anywhere.',
  /** Arriving from Save it on /start: what happens to what they made. */
  fromStart:
    'Your resume is ready. Create an account and it becomes your page; until then it’s kept in this browser.',
  github: 'Sign up with GitHub',
  githubNote:
    'Use GitHub if you already keep resume.json in a gist: your page picks it up.',
  or: 'or with email',
  username: 'Username',
  usernameHint: (name: string) =>
    `Your page: jsonresume.org/@${name || 'username'}`,
  email: 'Email',
  emailHint: 'We send a link to confirm it before your page goes live.',
  password: 'Password',
  passwordHint: 'At least 10 characters. A few words is fine.',
  submit: 'Create account',
  footer: { text: 'Already have an account?', link: 'Sign in' },
};

export const forgotPassword = {
  title: 'Forgot your password?',
  description: 'Enter your email and we’ll send a link to choose a new one.',
  email: 'Email',
  submit: 'Send the link',
  sent: (email: string) =>
    `If an account uses ${email}, a link is on its way. It works for an hour; check your spam folder if it doesn’t arrive.`,
  back: 'Back to sign in',
  link: 'Forgot your password?',
};

export const resetPassword = {
  title: 'Choose a new password',
  description: 'At least 10 characters. You’ll be signed out everywhere else.',
  password: 'New password',
  submit: 'Save and sign in',
  missing:
    'This page needs the link from your email. Ask for a new one if it has expired.',
};

export const settings = {
  usernameTitle: 'Username',
  usernameHint:
    'Your old address keeps redirecting for 90 days, then anyone can take it.',
  rename: 'Change username',
  renamed: (name: string) => `Done. Your page is now at /@${name}.`,
  deleteTitle: 'Delete account',
  deleteText:
    'Deletes your account, your saved resume and every view we recorded. Your username is free straight away. A resume in a GitHub gist stays on GitHub. This can’t be undone.',
  deleteConfirm: (name: string) => `Type ${name} to confirm`,
  deleteButton: 'Delete my account',
  leaveReason: 'Why are you leaving? (optional)',
  leaveReasons: {
    mistake: 'I signed up by mistake, or made a second account',
    private: 'I don’t want my resume public',
    'not-useful': 'It isn’t what I was looking for',
    other: 'Something else',
  },
  keepPrivate:
    'To keep your account but not your page, close this and switch on Keep my page private under Privacy: only you will see it.',
  gistStaysUp:
    'Your page shows your public gist, so it stays up after you delete your account. To take it down, keep it private instead: only you will see it, when signed in. Or make the gist secret, or delete it, on GitHub.',
  gistGoesPublic:
    'Your page is private now. It shows your public gist, so deleting your account makes it public again. To take it down for good, make the gist secret or delete it on GitHub.',
  keepPrivateInstead: 'Keep my page private instead',
  keptPrivate:
    'Done: your page is private. Only you see it, when signed in. You can close this.',
  keepPrivateFailed: 'That didn’t work. Try again, or use Privacy above.',
};

export const chooseUsername = {
  title: 'Choose your username',
  description: (login: string) =>
    `Someone on JSON Resume already has @${login.toLowerCase()}. Pick the name for your page; your gist resume comes with you.`,
  submit: 'Continue',
};

/** Live feedback while typing a username. */
export const username = {
  checking: 'Checking…',
  available: (name: string) => `@${name} is free.`,
  invalid: 'Use letters, numbers and single hyphens, up to 39 characters.',
  invalidTry: (name: string) =>
    `Use letters, numbers and single hyphens, up to 39 characters: “${name}” would work.`,
  reserved: 'That name is reserved.',
  taken: 'Taken. Try another.',
  github:
    'That’s a GitHub username with a resume. If it’s yours, sign up with GitHub to claim it.',
};

/** What a failed request means, by error tag. */
/** A refused sign-in, by why (InvalidCredentials' hint). */
export const signInHints: Record<string, string> = {
  'no-account':
    'No account uses that email. If your resume comes from a GitHub gist, use Continue with GitHub above: that signs you in as its owner. Otherwise check the spelling, or sign up below.',
  github:
    'That account signs in with GitHub: use Continue with GitHub above. To sign in with a password instead, set one with Forgot your password.',
  password:
    'That password isn’t right. Try again, or set a new one with Forgot your password.',
};

export const errors: Record<string, string> = {
  InvalidCredentials:
    'That email and password don’t match an account. If you signed up with GitHub, use Continue with GitHub.',
  EmailTaken:
    'An account already uses that email. Sign in instead, with your password or with GitHub.',
  TooManyAttempts: 'Too many attempts. Wait a few minutes, then try again.',
  GithubUnreachable:
    'GitHub isn’t answering, so we can’t confirm that username yet. Try again in a minute.',
  NoPendingSignup: 'That GitHub sign-in expired. Start again.',
  InvalidLink: 'That link is wrong, used or expired. Ask for a new one.',
  ConfirmationMismatch: 'That isn’t your username. Type it exactly to confirm.',
  InvalidResume: 'That isn’t a resume we can use.',
  Unauthorized: 'Your session ended. Sign in again.',
  default: 'Something went wrong. Try again.',
};

/** The ?error= a GitHub sign-in can come back with. */
export const githubErrors: Record<string, string> = {
  github: 'GitHub sign-in didn’t finish. Try again.',
  'github-expired':
    'That sign-in took too long, or was opened twice. Try again.',
  'github-cancelled':
    'GitHub sign-in was cancelled. Continue with GitHub to try again, or use your email.',
  'github-down': 'GitHub isn’t answering. Try again in a minute.',
  'github-unavailable': 'GitHub sign-in isn’t set up on this server.',
};
