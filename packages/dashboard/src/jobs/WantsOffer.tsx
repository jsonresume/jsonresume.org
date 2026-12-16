import { Button, Callout, Stack, Text } from '@jsonresume/ui';
import type { JobPreferences } from '@repo/api';
import { track } from '@repo/posthog/browser';
import { useRef, useState } from 'react';
import { jobsEvent } from './labels';
import { useSeenOnce } from './useSeenOnce';
import { PreferencesSheet } from './Wants';

/**
 * After the list, for someone who hasn't said what they want: the way to
 * the weekly email is the preferences form, not one click. The one-click
 * offer got no takers in 58 showings (30 at the top to 2026-12-09, 28
 * after the list to 2026-12-15; 25 of the 28 hadn't said what they want),
 * while 7 of the 12 people who saved the form turned the email on in it.
 */
export function WantsOffer({
  preferences,
  waiting,
}: {
  preferences: JobPreferences;
  /** Unmarked apply and stretch jobs. */
  waiting: number;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const shown = waiting > 0 && !preferences.weeklyEmail;
  useSeenOnce(box, shown, () =>
    track('weekly_email_offer', { action: 'shown', kind: 'wants', waiting })
  );
  if (!shown) return null;
  const edit = () => {
    jobsEvent('job_preferences_opened', { stated: false, from: 'offer' });
    setOpen(true);
  };
  return (
    <div ref={box}>
      <Callout tone="brand" title="Want the next ones by email?">
        <Stack gap={3}>
          <Text as="span">
            Tell us what you want first: pay, where you’ll work, industries
            you’d rather skip. Every job is decided again with it, and the form
            can send you new ones on Mondays.
          </Text>
          <span>
            <Button size="sm" variant="primary" onClick={edit}>
              Set what you want
            </Button>
          </span>
        </Stack>
      </Callout>
      <PreferencesSheet
        open={open}
        onOpenChange={setOpen}
        preferences={preferences}
      />
    </div>
  );
}
