import { useFocusEffect, useNavigation } from 'expo-router';
import { useCallback } from 'react';

// An old or unknown address below /teacher goes to /teacher. Not <Redirect>:
// that asks the navigator to "replace", which a drawer does not do, so the page
// would stay blank. Resetting works in every shell, and leaves no history that
// Back would return to.
export default function TeacherUnknownPage() {
  const navigation = useNavigation();
  useFocusEffect(
    useCallback(() => {
      navigation.reset({ index: 0, routes: [{ name: 'index' as never }] });
    }, [navigation]),
  );
  return null;
}
