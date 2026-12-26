import { useEffect } from 'react';

/**
 * A held Enter presses only what it was pressed on (web). A press can open a
 * list, close one or move the focus, and the key goes on repeating on whatever
 * has the focus by then: a repeat that reaches another element than the one the
 * key was first pressed on does nothing. A phone has no document: nothing there.
 */
export default function useHeldEnter() {
  useEffect(() => {
    if (typeof document === 'undefined') return;
    let pressedOn: EventTarget | null = null;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter') return;
      if (!event.repeat) {
        pressedOn = event.target;
        return;
      }
      if (event.target === pressedOn) return;
      event.preventDefault();
      event.stopPropagation();
    };
    // Before the element's own listeners.
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, []);
}
