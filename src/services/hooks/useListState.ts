import { useEffect, useRef, useState } from 'react';
import type { ListUnavailableReason } from '../api/listFailure';
import useConnectivity from './useConnectivity';

/**
 * The part the list hooks (subjects, grades, modules, lessons of a module,
 * activities of a lesson) share: whether the last fetch failed, whether the
 * device is offline, the "nothing to show and no way to get it" answer the
 * screen turns into a message, and a refetch when the connection comes back
 * (as useLibrary does). `refetch` may change every render; the latest is used.
 *
 * `unavailable` is only ever set for an EMPTY list: a copy on screen is never
 * replaced by a message, and a fetch still loading online says nothing yet. An
 * offline device with nothing to show says so at once, rather than after the
 * request times out.
 */
export function useListState(isEmpty: boolean, refetch: () => unknown) {
  const { isOffline } = useConnectivity();
  const [failure, setFailure] = useState<ListUnavailableReason | null>(null);
  const wasOffline = useRef(isOffline);
  const latest = useRef(refetch);
  latest.current = refetch;

  useEffect(() => {
    if (wasOffline.current && !isOffline) latest.current();
    wasOffline.current = isOffline;
  }, [isOffline]);

  const unavailable: ListUnavailableReason | null = !isEmpty
    ? null
    : isOffline
      ? 'needsConnection'
      : failure;

  return { isOffline, setFailure, unavailable };
}
