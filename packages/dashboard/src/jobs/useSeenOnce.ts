import { type RefObject, useEffect } from 'react';

/**
 * Calls onSeen once when the box is scrolled into view while shown (at
 * once where IntersectionObserver is missing), and again each time it
 * reappears.
 */
export function useSeenOnce(
  box: RefObject<HTMLElement | null>,
  shown: boolean,
  onSeen: () => void
) {
  useEffect(() => {
    const node = box.current;
    if (!shown || !node) return;
    if (typeof IntersectionObserver === 'undefined') return onSeen();
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      seen.disconnect();
      onSeen();
    });
    seen.observe(node);
    return () => seen.disconnect();
    // Once per time it appears, not per change in what it reports.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);
}
