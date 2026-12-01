import { useAtomSet } from '@effect/atom-react';
import { Button, Callout } from '@jsonresume/ui';
import { Predicate } from 'effect';
import { useEffect, useState } from 'react';
import type { Json } from '../values';
import { clearStartDraft, readStartDraft } from './draft';
import { startEvent } from './events';
import {
  START_THEMES,
  startResumeAtom,
  startStepAtom,
  startThemeAtom,
} from './state';

const themeOf = (resume: Json): string | undefined => {
  const meta = Predicate.isObject(resume) ? resume['meta'] : undefined;
  const theme = Predicate.isObject(meta) ? meta['theme'] : undefined;
  return Predicate.isString(theme) ? theme : undefined;
};

/**
 * The resume last seen in the preview, when its owner came back without
 * signing up (one in four who reached sign-up from here left it within
 * seconds, and some who left the preview imported it again): back to its
 * preview, in the theme they picked, instead of starting again.
 */
export function PickUp() {
  const setResume = useAtomSet(startResumeAtom);
  const setTheme = useAtomSet(startThemeAtom);
  const setStep = useAtomSet(startStepAtom);
  const [draft, setDraft] = useState<Json>();
  // After hydration: the draft is in this browser, not in the page.
  useEffect(() => setDraft(readStartDraft()?.resume), []);
  if (!draft) return null;

  return (
    <Callout tone="info" title="Your resume is still here">
      <Button
        variant="primary"
        onClick={() => {
          const theme = themeOf(draft);
          if (theme && START_THEMES.includes(theme)) setTheme(theme);
          setResume(draft);
          startEvent('start_draft_resumed', {});
          setStep('preview');
        }}
      >
        Pick up where you left off
      </Button>{' '}
      <Button
        variant="ghost"
        onClick={() => {
          clearStartDraft();
          setDraft(undefined);
        }}
      >
        Start over
      </Button>
    </Callout>
  );
}
