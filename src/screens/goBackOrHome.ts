import { router } from 'expo-router';

/**
 * The back action of a drill-down screen's "unavailable" message: the screen
 * before it, or Home when there is none (a reload, or a link opened directly).
 * Shown from somewhere else than the learner's pages, `leave` takes the place
 * of Home.
 */
export function goBackOrHome(
  navigation: { canGoBack: () => boolean },
  leave?: () => void,
) {
  if (navigation.canGoBack()) router.back();
  else if (leave) leave();
  else router.replace('/home/subjects');
}
