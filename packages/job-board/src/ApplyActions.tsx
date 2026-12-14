import { Button, CopyButton } from '@jsonresume/ui';
import * as s from './job.css';

/**
 * A job page's way to apply. By email, the address shows with a copy
 * button: on desktop, where most job visitors are, a mailto link does
 * nothing without a mail app, and 14 of 35 sessions clicked an email Apply
 * again (one 39 times) against 5 of 32 for a web link (30 days to
 * 2026-12-14).
 */
export function ApplyActions({ href }: { href: string }) {
  if (!href.startsWith('mailto:'))
    return (
      <Button asChild variant="primary">
        <a href={href} rel="nofollow noopener" data-action="apply">
          Apply
        </a>
      </Button>
    );
  const address = href.slice('mailto:'.length);
  return (
    <span className={s.applyEmail}>
      <Button asChild variant="primary">
        <a href={href} rel="nofollow noopener" data-action="apply">
          Apply by email
        </a>
      </Button>
      <span className={s.address}>{address}</span>
      <CopyButton
        value={address}
        label="Copy address"
        variant="secondary"
        data-action="copy-email"
      />
    </span>
  );
}
