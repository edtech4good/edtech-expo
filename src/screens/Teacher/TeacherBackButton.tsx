import { BackButton } from '@/components';
import { router, useFocusEffect, useNavigation } from 'expo-router';
import { useCallback } from 'react';
import { BackHandler } from 'react-native';

export type TeacherParent = '/teacher/learners' | '/teacher/scores';

/**
 * Back from a teacher's detail page: to the page the teacher came from, and to
 * `parent` when there is none (a reload, a link). The history asked is that of
 * the teacher's own navigator: the app's router would also count the sign-in
 * page underneath. For the header's arrow and for a page's own Back button.
 */
export function useTeacherBack(parent: TeacherParent) {
  const navigation = useNavigation();

  const cameFromSomewhere = useCallback(() => {
    // A drawer also keeps an entry for being open: only pages count.
    const history: Array<{ type: string }> =
      (navigation.getState() as { history?: Array<{ type: string }> })
        ?.history ?? [];
    return history.filter(entry => entry.type === 'route').length > 1;
  }, [navigation]);

  const back = useCallback(() => {
    if (cameFromSomewhere()) navigation.goBack();
    else router.navigate(parent);
  }, [cameFromSomewhere, navigation, parent]);

  return { back, cameFromSomewhere };
}

/** The back arrow of a detail page's header; it takes Android's Back too. */
export default function TeacherBackButton({ parent }: { parent: TeacherParent }) {
  const { back, cameFromSomewhere } = useTeacherBack(parent);

  // Android's Back button. With a page to go back to, the navigator does that
  // itself; without one it would leave the app.
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          if (cameFromSomewhere()) return false;
          router.navigate(parent);
          return true;
        },
      );
      return () => subscription.remove();
    }, [cameFromSomewhere, parent]),
  );

  return <BackButton onPress={back} />;
}
