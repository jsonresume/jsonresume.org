import { trackLeaving } from '@repo/posthog/browser';
import { useEffect, useRef } from 'react';

type Kind = 'file' | 'text';

/**
 * Tracks people who leave while their resume is still being read
 * (start_import_left: what it was and how long they waited), whether they
 * close the page or go elsewhere on the site. In two weeks 3 of about 100
 * who chose a file on /start never saw the result (2026-12-08).
 */
export function useLeftWhileReading() {
  const reading = useRef<{ kind: Kind; at: number } | null>(null);
  useEffect(() => {
    const left = () => {
      const was = reading.current;
      if (!was) return;
      reading.current = null;
      trackLeaving('start_import_left', {
        kind: was.kind,
        seconds: Math.round((Date.now() - was.at) / 1000),
      });
    };
    window.addEventListener('pagehide', left);
    return () => {
      window.removeEventListener('pagehide', left);
      left();
    };
  }, []);
  return {
    begin: (kind: Kind) => {
      reading.current = { kind, at: Date.now() };
    },
    end: () => {
      reading.current = null;
    },
  };
}
