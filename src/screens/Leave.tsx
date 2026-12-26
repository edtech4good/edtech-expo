import { useEffect } from 'react';

/** A page with nothing to show: leaves, and draws nothing. */
export default function Leave({ leave }: { leave: () => void }) {
  useEffect(() => {
    // Not in the same pass: opened by its address, the navigator above is not
    // yet ready to be told anything while the page's effects run.
    const later = setTimeout(leave, 0);
    return () => clearTimeout(later);
  }, [leave]);
  return null;
}
