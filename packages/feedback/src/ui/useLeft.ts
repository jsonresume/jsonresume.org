import { trackLeaving } from '@repo/posthog/browser';
import { useEffect, useRef } from 'react';
import { type CardContext, cardEvent } from '../events';

/**
 * Counts a card that was neither answered nor closed: when the page closes
 * (to: page, by beacon) or a task puts it away (to: task), with how long it
 * was on screen. Of 47 people asked in two weeks to 12-12, 36 did neither
 * yet stayed a median 7.5 minutes: unseen, or seen for a moment before a
 * page load took it away? Call the returned function once it is answered
 * or closed.
 */
export function useLeft(at: CardContext): () => void {
  const open = useRef(true);
  const since = useRef(Date.now());
  const context = useRef(at);
  context.current = at;

  useEffect(() => {
    const left = (to: 'page' | 'task') => {
      if (!open.current) return;
      open.current = false;
      const seconds = Math.round((Date.now() - since.current) / 1000);
      cardEvent(
        'left',
        context.current,
        { seconds, to },
        to === 'page' ? trackLeaving : undefined
      );
    };
    const onPageHide = () => left('page');
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      left('task');
    };
  }, []);

  return () => {
    open.current = false;
  };
}
