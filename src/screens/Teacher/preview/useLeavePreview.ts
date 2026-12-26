import { useFocusEffect, useNavigation } from 'expo-router';
import { useCallback, useRef } from 'react';
import { BackHandler } from 'react-native';

interface State {
  index: number;
  routes: Array<{ state?: { index?: number } }>;
  history?: Array<{ type: string }>;
}

/** What the preview shows: where its parent page is. */
export interface PreviewOf {
  lessonid?: string;
  levelid?: string;
}

function parentOf({ lessonid, levelid }: PreviewOf) {
  if (levelid) return { name: 'scores/module/[levelid]', params: { levelid } };
  if (lessonid) return { name: 'scores/[lessonid]', params: { lessonid } };
  return { name: 'scores/index' };
}

/**
 * Leaves the preview in one step, whatever page of it is open. To be called in
 * the preview's layout, whose navigation is the teacher's navigator: going
 * back there leaves its history as it was before the preview was opened. With
 * no history (a reload, a link) the parent page takes the preview's place, so
 * that Back does not open the preview again. Takes Android's Back then too.
 */
export function useLeavePreview(of: PreviewOf) {
  const navigation = useNavigation();
  const current = useRef(of);
  current.current = of;

  const cameFromSomewhere = useCallback(() => {
    // A drawer also keeps an entry for being open: only pages count.
    const history = (navigation.getState() as State)?.history ?? [];
    return history.filter(entry => entry.type === 'route').length > 1;
  }, [navigation]);

  const leave = useCallback(() => {
    if (cameFromSomewhere()) navigation.goBack();
    else navigation.reset({ index: 0, routes: [parentOf(current.current)] } as never);
  }, [cameFromSomewhere, navigation]);

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        const state = navigation.getState() as State;
        // Somewhere to go back to, in the preview or before it: as usual.
        if (cameFromSomewhere() || (state.routes[state.index]?.state?.index ?? 0) > 0)
          return false;
        leave();
        return true;
      });
      return () => subscription.remove();
    }, [cameFromSomewhere, leave, navigation]),
  );

  return leave;
}
