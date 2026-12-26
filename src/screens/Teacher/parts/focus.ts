import { AccessibilityInfo, findNodeHandle, Platform } from 'react-native';

/** Moves the keyboard's (web) or the screen reader's (phone) focus to a node. */
export function moveFocusTo(node: unknown) {
  if (!node) return;
  if (Platform.OS === 'web') {
    (node as { focus?: () => void }).focus?.();
    return;
  }
  const tag = findNodeHandle(node as Parameters<typeof findNodeHandle>[0]);
  if (tag) AccessibilityInfo.setAccessibilityFocus(tag);
}
