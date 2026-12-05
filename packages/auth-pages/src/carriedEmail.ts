/**
 * The email someone tried to sign in with, carried to the sign-up form in
 * this tab only. Not in the URL: addresses would land in server logs and
 * analytics. A convenience: storage can be unavailable.
 */
const KEY = 'jr-signup-email';

export function carryEmail(email: string) {
  try {
    sessionStorage.setItem(KEY, email);
  } catch {
    // Storage blocked: the form starts empty.
  }
}

/** The carried email, once: it is removed as it is read. */
export function takeCarriedEmail(): string | undefined {
  try {
    const email = sessionStorage.getItem(KEY) ?? undefined;
    sessionStorage.removeItem(KEY);
    return email;
  } catch {
    return undefined;
  }
}
