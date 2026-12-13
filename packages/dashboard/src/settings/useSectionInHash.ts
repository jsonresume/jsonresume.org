import { useEffect, useRef } from 'react';

/**
 * Brings the section a link names (/dashboard/settings#privacy) into view
 * once the page has drawn it. The browser looks for it on arrival, before
 * the account loads and the cards exist, so links from the editor, /mcp
 * and /developers to a card landed at the top of the page instead.
 */
export function useSectionInHash(ready: boolean) {
  const done = useRef(false);
  useEffect(() => {
    if (!ready || done.current) return;
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    // After this render's layout, so the cards above it have their size;
    // marked done only then, as a cancelled first run (strict mode) left none.
    const frame = window.requestAnimationFrame(() => {
      done.current = true;
      document.getElementById(id)?.scrollIntoView({ block: 'start' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [ready]);
}
