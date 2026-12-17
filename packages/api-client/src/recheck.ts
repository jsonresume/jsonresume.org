import { useAtomRefresh, useAtomSet } from '@effect/atom-react';
import { Exit } from 'effect';
import { useEffect } from 'react';
import { accountAtom, ApiClient } from './client';

/** The account read on the side: a failure here leaves accountAtom as it was. */
const accountCheckAtom = ApiClient.mutation('account', 'get');

/**
 * While the account waits on its email link, check it again whenever this
 * tab comes back: the link is often opened on a phone (12 of 19 signed-out
 * opens, 30 days to 2026-12-17) while this tab stays signed in, still
 * saying "confirm your email" until a reload. accountAtom is refreshed only
 * once the check finds the change, so a check made offline (a laptop waking
 * before its Wi-Fi) never blanks a page.
 */
export const useRecheckAccountOnReturn = (waiting: boolean) => {
  const refresh = useAtomRefresh(accountAtom);
  const check = useAtomSet(accountCheckAtom, { mode: 'promiseExit' });
  useEffect(() => {
    if (!waiting) return;
    // Not on load's own focus, nor on every quick switch of tabs.
    let last = Date.now();
    const back = async () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < 5000)
        return;
      last = Date.now();
      const exit = await check({});
      if (
        Exit.isSuccess(exit) &&
        (exit.value.emailVerified || exit.value.github !== null)
      )
        refresh();
    };
    const onBack = () => void back();
    document.addEventListener('visibilitychange', onBack);
    window.addEventListener('focus', onBack);
    return () => {
      document.removeEventListener('visibilitychange', onBack);
      window.removeEventListener('focus', onBack);
    };
  }, [waiting, refresh, check]);
};
