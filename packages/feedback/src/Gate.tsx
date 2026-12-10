import { lazy, Suspense, useEffect, useState } from 'react';
import { type FeedbackQuestion, questionOn } from './questions';
import { DWELL_MS, due, quietOn, recall, remember, seen } from './remember';

const FeedbackCard = lazy(() => import('./ui/FeedbackCard'));

const automated = () =>
  typeof navigator !== 'undefined' && navigator.webdriver === true;

/**
 * Mounted once at the root, on every page: counts pages seen and, when the
 * week's question is due (remember.ts), loads and shows the card after
 * DWELL_MS on a visible page. Renders nothing on the server and until then,
 * and stays light: the card, with Effect and the API client, is a separate
 * chunk loaded only to show.
 */
export function FeedbackGate({ path }: { path: string }) {
  const [question, setQuestion] = useState<FeedbackQuestion>();

  useEffect(() => {
    remember(seen);
  }, [path]);

  useEffect(() => {
    if (question || automated()) return;
    const asked = questionOn(new Date());
    if (!due(recall(), asked, path, Date.now())) return;
    const timer = window.setTimeout(() => {
      const now = Date.now();
      if (document.visibilityState !== 'visible') return;
      if (!due(recall(), asked, path, now)) return;
      remember((r) => ({ ...r, shownAt: now }));
      setQuestion(asked);
    }, DWELL_MS);
    return () => window.clearTimeout(timer);
  }, [path, question]);

  // Moving into a task (the editor, signing in) puts it away unanswered.
  if (!question || quietOn(path)) return null;
  return (
    <Suspense fallback={null}>
      <FeedbackCard
        question={question}
        path={path}
        onDone={() => setQuestion(undefined)}
      />
    </Suspense>
  );
}
