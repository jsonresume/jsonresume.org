import { useAtomValue } from '@effect/atom-react';
import type { HiddenField } from '@repo/api';
import { accountAtom, privacyAtom } from '@repo/api-client';
import { AsyncResult } from 'effect/reactivity';
import type { ReactNode } from 'react';
import type { Path } from '../values';

/** Where Settings keeps the switches that hide contact details. */
export const PRIVACY_SETTINGS = '/dashboard/settings#privacy';
/** The switch to a copy kept on jsonresume.org (the dashboard's StoredCard). */
export const SAVED_HERE = '/dashboard/resume#saved-here';

/** The contact detail a field holds, if Settings can hide it. */
export const hideableAt = (path: Path): HiddenField | undefined => {
  const key = path.join('.');
  if (key === 'basics.email') return 'email';
  if (key === 'basics.phone') return 'phone';
  return key === 'basics.location.address' ||
    key === 'basics.location.postalCode'
    ? 'address'
    : undefined;
};

/** The schema's descriptions don't always end a sentence ("E.g. 712-117-2923"). */
const sentence = (text: string) =>
  /[.!?)]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`;

/**
 * Under a contact field: whether the public page shows it, and where to
 * hide it. People asked how to keep contact details off a public resume
 * (feedback, 2026-12-10) while the switches sat unseen in Settings: 282 of
 * 308 resumes showed an email and 213 a phone, and 35 accounts hid any.
 */
export function PrivacyHint({
  field,
  description,
}: {
  field: HiddenField;
  description: string | undefined;
}) {
  const privacy = useAtomValue(privacyAtom);
  const account = useAtomValue(accountAtom);
  const hidden =
    AsyncResult.isSuccess(privacy) && privacy.value.hidden.includes(field);
  // Saves go to a gist that feeds the page (as the editor's Save does):
  // hiding keeps it off jsonresume.org, not off GitHub. 251 of 408
  // accounts read a gist, and 22 of them hide a detail (2026-12-13).
  const gist =
    AsyncResult.isSuccess(account) &&
    account.value.source === 'gist' &&
    account.value.github !== null;
  const lead = description ? `${sentence(description)} ` : '';
  if (gist && hidden)
    return (
      <>
        {lead}Hidden from your page here, but your public gist on GitHub still
        has it. <a href={SAVED_HERE}>Keep your resume on jsonresume.org</a>.
      </>
    );
  if (gist)
    return (
      <>
        {lead}Shown on your public page and in your public gist.{' '}
        <a href={PRIVACY_SETTINGS}>Hide it on your page</a>, or{' '}
        <a href={SAVED_HERE}>keep your resume on jsonresume.org</a>.
      </>
    );
  return (
    <>
      {lead}
      {hidden ? (
        <>
          Hidden from your public page and downloads (
          <a href={PRIVACY_SETTINGS}>Privacy settings</a>).
        </>
      ) : (
        <>
          Shown on your public page.{' '}
          <a href={PRIVACY_SETTINGS}>Hide it in Privacy settings</a>.
        </>
      )}
    </>
  );
}

/** A field's hint: its description, and for a contact detail, its privacy. */
export const fieldHint = (
  path: Path,
  description: string | undefined
): ReactNode => {
  const field = hideableAt(path);
  return field ? (
    <PrivacyHint field={field} description={description} />
  ) : (
    description
  );
};
