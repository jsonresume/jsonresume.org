import { useAtomSet } from '@effect/atom-react';
import { Button, Callout, Stack, Text } from '@jsonresume/ui';
import type { JobPreferences } from '@repo/api';
import { keys, saveJobPreferencesAtom } from '@repo/api-client';
import { track } from '@repo/posthog/browser';
import { Exit } from 'effect';
import { useEffect, useRef, useState } from 'react';

const DISMISSED = 'jr:weekly-email-offer';

const dismissedHere = () => {
  try {
    return window.localStorage.getItem(DISMISSED) === '1';
  } catch {
    return false;
  }
};

/**
 * Offers the weekly jobs email (@repo/job-digest) to someone who has jobs
 * to apply for and hasn't turned it on: one click turns it on, "Not now"
 * hides the offer in this browser. The preferences sheet can change it
 * either way later.
 */
export function WeeklyEmailOffer({
  preferences,
  waiting,
}: {
  preferences: JobPreferences;
  /** Unmarked apply and stretch jobs: what an email would have carried. */
  waiting: number;
}) {
  const save = useAtomSet(saveJobPreferencesAtom, { mode: 'promiseExit' });
  const [state, setState] = useState<'offer' | 'busy' | 'on' | 'hidden'>(() =>
    dismissedHere() ? 'hidden' : 'offer'
  );
  // Whether the offer is what keeps the email small (3 subscribers on
  // 2026-12-01): how often it is seen, taken and put off. Seen means
  // scrolled to, now that it sits after the list.
  const shown = !preferences.weeklyEmail && state === 'offer' && waiting > 0;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = box.current;
    if (!shown || !node) return;
    if (typeof IntersectionObserver === 'undefined') {
      track('weekly_email_offer', { action: 'shown', waiting });
      return;
    }
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      seen.disconnect();
      track('weekly_email_offer', { action: 'shown', waiting });
    });
    seen.observe(node);
    return () => seen.disconnect();
    // Once per time it appears, not per change in the count.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);
  if (preferences.weeklyEmail && state !== 'on') return null;
  if (state === 'hidden' || waiting === 0) return null;
  if (state === 'on')
    return (
      <Callout tone="success">
        On. Jobs to apply for will come on Mondays; every email can turn it off.
      </Callout>
    );
  const turnOn = async () => {
    setState('busy');
    const exit = await save({
      payload: { ...preferences, weeklyEmail: true },
      query: { source: 'you' },
      reactivityKeys: keys.jobs,
    });
    setState(Exit.isSuccess(exit) ? 'on' : 'offer');
    if (Exit.isSuccess(exit))
      track('weekly_email_offer', { action: 'accepted', waiting });
  };
  const notNow = () => {
    try {
      window.localStorage.setItem(DISMISSED, '1');
    } catch {
      // Private mode: it just shows again next time.
    }
    setState('hidden');
    track('weekly_email_offer', { action: 'dismissed', waiting });
  };
  return (
    <div ref={box}>
      <Callout tone="brand" title="Want the next ones by email?">
        <Stack gap={3}>
          <Text as="span">
            That’s the list for now. On Mondays, up to five new jobs to apply
            for from the last month of posts, decided like these, none sent
            twice. Nothing new for you, no email.
          </Text>
          <Stack direction="row" wrap gap={2}>
            <Button
              size="sm"
              variant="primary"
              loading={state === 'busy'}
              onClick={() => void turnOn()}
            >
              Email me on Mondays
            </Button>
            <Button size="sm" variant="ghost" onClick={notNow}>
              Not now
            </Button>
          </Stack>
        </Stack>
      </Callout>
    </div>
  );
}
