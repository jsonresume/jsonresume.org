import { Callout, Link } from '@jsonresume/ui';
import { track, trackLeaving } from '@repo/posthog/browser';
import { useEffect } from 'react';

/** Where the switch to a copy saved on jsonresume.org lives (StoredCard). */
export const SAVED_HERE = '/dashboard/resume#saved-here';

/**
 * Hiding details, or the whole page, keeps them off jsonresume.org, but a
 * page that reads a public gist still has them on GitHub. Asked through the
 * feedback card (12-10): "a public gist compels to make some contact details
 * public". The answer was a switch on another page they hadn't found.
 */
export function GistNote({ hiding }: { hiding: boolean }) {
  useEffect(() => {
    if (hiding) track('privacy_gist_note', { action: 'shown' });
  }, [hiding]);
  if (!hiding) return null;
  return (
    <Callout tone="info">
      Your resume comes from a public gist, so anyone can still read it on
      GitHub, these details included. To keep them off GitHub,{' '}
      <Link
        href={SAVED_HERE}
        onClick={() => trackLeaving('privacy_gist_note', { action: 'clicked' })}
      >
        keep your resume on jsonresume.org instead
      </Link>
      , then delete the gist or take the details out of it.
    </Callout>
  );
}
