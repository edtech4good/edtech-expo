import { useCallback, useRef } from 'react';
import { useFocusEffect } from 'expo-router';

/**
 * Takes the list to its top. A page that is not shown cannot be scrolled (on
 * the web it has no height), so for one it happens when it is shown again.
 * Without a call, a page that is shown again stays where it was.
 */
export default function useStartAtTop(scrollToTop: () => void): () => void {
  const shown = useRef(false);
  const owed = useRef(false);
  const scroll = useRef(scrollToTop);
  scroll.current = scrollToTop;
  useFocusEffect(
    useCallback(() => {
      shown.current = true;
      if (owed.current) {
        owed.current = false;
        scroll.current();
      }
      return () => {
        shown.current = false;
      };
    }, []),
  );
  return useCallback(() => {
    if (shown.current) scroll.current();
    else owed.current = true;
  }, []);
}
