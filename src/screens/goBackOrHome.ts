import { router } from 'expo-router';

/**
 * The back action of a drill-down screen's "unavailable" message: the screen
 * before it, or Home when there is none (a reload, or a link opened directly).
 */
export function goBackOrHome(navigation: { canGoBack: () => boolean }) {
  if (navigation.canGoBack()) router.back();
  else router.replace('/home/subjects');
}
