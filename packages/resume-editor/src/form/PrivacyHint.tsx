import { useAtomValue } from '@effect/atom-react';
import type { HiddenField } from '@repo/api';
import { privacyAtom } from '@repo/api-client';
import { AsyncResult } from 'effect/reactivity';
import type { ReactNode } from 'react';
import type { Path } from '../values';

/** Where Settings keeps the switches that hide contact details. */
export const PRIVACY_SETTINGS = '/dashboard/settings#privacy';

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
  const hidden =
    AsyncResult.isSuccess(privacy) && privacy.value.hidden.includes(field);
  return (
    <>
      {description ? `${sentence(description)} ` : ''}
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
