import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';

import { moveFocusTo } from './focus';

/**
 * Open and closed, and the field to go back to. On web the dialog's own focus
 * trap returns the keyboard; on a phone the screen reader is sent back.
 */
export function useDialog() {
  const field = useRef<View>(null);
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  const show = useCallback(() => setOpen(true), []);
  const close = useCallback(() => {
    setOpen(false);
    if (Platform.OS !== 'web') {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => moveFocusTo(field.current), 350);
    }
  }, []);
  return { field, open, show, close };
}
