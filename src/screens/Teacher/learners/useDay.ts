import { useMemo } from 'react';

/**
 * `now`, held still for as long as the calendar day is the same. The pages
 * count whole days from it, so memoised rows need not change every render.
 */
export default function useDay(now: Date): Date {
  const day = now.toDateString();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => now, [day]);
}
