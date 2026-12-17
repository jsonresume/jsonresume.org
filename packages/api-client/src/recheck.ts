import { useAtomRefresh } from '@effect/atom-react';
import { useEffect } from 'react';
import { accountAtom } from './client';

/**
 * While the account waits on its email link, read it again whenever this
 * tab comes back: the link is often opened on a phone (12 of 19 signed-out
 * opens, 30 days to 2026-12-17) while this tab stays signed in, still
 * saying "confirm your email" until a reload.
 */
export const useRecheckAccountOnReturn = (waiting: boolean) => {
  const refresh = useAtomRefresh(accountAtom);
  useEffect(() => {
    if (!waiting) return;
    // Not on load's own focus, nor on every quick switch of tabs.
    let last = Date.now();
    const back = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < 5000)
        return;
      last = Date.now();
      refresh();
    };
    document.addEventListener('visibilitychange', back);
    window.addEventListener('focus', back);
    return () => {
      document.removeEventListener('visibilitychange', back);
      window.removeEventListener('focus', back);
    };
  }, [waiting, refresh]);
};
