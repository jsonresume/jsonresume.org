import { hasSignedInHint } from '@repo/api-client/hints';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { FEEDBACK_HASH, OPEN_FEEDBACK } from './open';
import { type FeedbackQuestion, questionOn } from './questions';
import { DWELL_MS, due, quietOn, recall, remember, seen } from './remember';

const FeedbackCard = lazy(() => import('./ui/FeedbackCard'));

const automated = () =>
  typeof navigator !== 'undefined' && navigator.webdriver === true;

/**
 * Asked once in this tab, whatever storage says: with storage off, it would
 * otherwise ask on every page.
 */
let askedInTab = false;

/** For tests: a fresh tab. */
export const newTab = () => {
  askedInTab = false;
};

interface Showing {
  question: FeedbackQuestion;
  /** Opened from a Feedback link or #feedback, not asked by us. */
  invited: boolean;
}

/**
 * Mounted once at the root, on every page: counts pages seen and, when the
 * week's question is due (remember.ts), loads and shows the card after
 * DWELL_MS on a visible page; a Feedback link (open.ts) shows it at once.
 * Renders nothing on the server and until then, and stays light: the card,
 * with Effect and the API client, is a separate chunk loaded only to show.
 */
export function FeedbackGate({ path }: { path: string }) {
  const [showing, setShowing] = useState<Showing>();
  const here = useRef(path);
  here.current = path;

  useEffect(() => {
    remember(seen);
  }, [path]);

  useEffect(() => {
    const open = () => {
      const question = questionOn(new Date(), here.current);
      if (question) setShowing({ question, invited: true });
    };
    const onHash = () => {
      if (window.location.hash === FEEDBACK_HASH) open();
    };
    onHash();
    window.addEventListener(OPEN_FEEDBACK, open);
    window.addEventListener('hashchange', onHash);
    return () => {
      window.removeEventListener(OPEN_FEEDBACK, open);
      window.removeEventListener('hashchange', onHash);
    };
  }, []);

  // Moving into a task (the editor, signing in) puts an asked card away for
  // good: it came back after each visit to the editor, counted as shown
  // again (one browser, six times on 12-10). One asked for stays.
  useEffect(() => {
    if (showing && !showing.invited && quietOn(path)) setShowing(undefined);
  }, [path, showing]);

  // Asked only of signed-in people: of those asked in the week to 12-13, 2
  // of 14 signed in answered, against 1 of 55 signed out (13 closed it, 11
  // left it). The Feedback link still opens it for anyone.
  useEffect(() => {
    if (showing || askedInTab || automated() || !hasSignedInHint()) return;
    const asked = questionOn(new Date(), path);
    if (!due(recall(), asked, path, Date.now())) return;
    const timer = window.setTimeout(() => {
      const now = Date.now();
      if (document.visibilityState !== 'visible') return;
      if (askedInTab || !due(recall(), asked, path, now)) return;
      askedInTab = true;
      remember((r) => ({ ...r, shownAt: now }));
      setShowing({ question: asked, invited: false });
    }, DWELL_MS);
    return () => window.clearTimeout(timer);
  }, [path, showing]);

  if (!showing || (!showing.invited && quietOn(path))) return null;
  return (
    <Suspense fallback={null}>
      <FeedbackCard
        question={showing.question}
        invited={showing.invited}
        path={path}
        onDone={() => setShowing(undefined)}
      />
    </Suspense>
  );
}
