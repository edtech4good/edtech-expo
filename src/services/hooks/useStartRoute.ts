/**
 * Moves a restored session on from where the app was opened, once, and says
 * when start-up's cover may go (what to do at each address: `startStep`).
 */
import { useEffect, useRef } from 'react';

import { startStep } from '../session';

/**
 * Last resort: if the redirect for a signed-in user never takes effect, drop
 * the cover rather than hold the user behind the start screen for good.
 */
export const START_ROUTE_COVER_MAX_MS = 4000;

export default function useStartRoute({
  isReady,
  pendingStart,
  openedOn,
  pathname,
  replace,
  finish,
}: {
  /** Start-up is over and the stack is mounted. */
  isReady: boolean;
  /** Where the signed-in user belongs; null when there is nothing to do. */
  pendingStart: string | null;
  openedOn: string | undefined;
  pathname: string;
  /** Both must keep their identity between renders. */
  replace: (to: string) => void;
  finish: () => void;
}) {
  const routedRef = useRef(false);

  // A cold start (or a web reload still on the login screen) moves on.
  useEffect(() => {
    // Not before the stack has mounted: there is nothing to navigate yet.
    if (!isReady || !pendingStart) return;
    // A teacher who opened one of their own pages is left there: nothing is
    // navigated, and the cover waits for the router to report that page.
    const step = startStep(openedOn, pendingStart, pathname);
    if (step !== 'done') {
      if (step === 'go' && !routedRef.current) {
        routedRef.current = true;
        replace(pendingStart);
      }
      const failsafe = setTimeout(finish, START_ROUTE_COVER_MAX_MS);
      return () => clearTimeout(failsafe);
    }
    // Already somewhere else (a web reload deep in the app): leave it be.
    finish();
  }, [isReady, pendingStart, pathname, openedOn, replace, finish]);
}
