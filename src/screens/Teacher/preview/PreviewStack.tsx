import { Stack, useGlobalSearchParams } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Platform } from 'react-native';

import BackButton from '@/components/buttons/BackButton';
import { useLearnerStackOptions } from '@/components/ui/useLearnerStackOptions';
import { useAppDispatch } from '@/redux';
import { ResultActions, SelectionActions } from '@/redux/slices';
import { LearnerRoutesContext } from '@/screens/learnerRoutes';

import { previewRoutes } from './addresses';
import { useLeavePreview } from './useLeavePreview';

/**
 * The learner's lesson, video, practice, quiz and result pages as a teacher
 * opens them: the learner's header, and a map of addresses that stays here.
 */
export default function PreviewStack() {
  const { lessonid, kind, levelid } = useGlobalSearchParams<{
    lessonid?: string;
    kind?: string;
    levelid?: string;
  }>();
  const leave = useLeavePreview({
    lessonid,
    levelid: kind === 'level' ? levelid : undefined,
  });
  const routes = useMemo(() => previewRoutes(lessonid, leave), [lessonid, leave]);
  const { screenOptions, practiceOptions, quizOptions, resultOptions } =
    useLearnerStackOptions();

  // Leaving leaves nothing chosen behind.
  const dispatch = useAppDispatch();
  useEffect(
    () => () => {
      dispatch(SelectionActions.selectLesson(undefined));
      dispatch(SelectionActions.selectModule(undefined));
      dispatch(SelectionActions.clearModuleResource());
      dispatch(ResultActions.clearResult());
    },
    [dispatch],
  );

  // The lesson's page is the first: its arrow leaves.
  const arrowLeaves = () => <BackButton onPress={leave} />;

  return (
    <LearnerRoutesContext.Provider value={routes}>
      <Stack screenOptions={screenOptions}>
        <Stack.Screen
          name="index"
          options={{ headerTitle: () => null, headerLeft: arrowLeaves }}
        />
        <Stack.Screen name="learning" />
        <Stack.Screen name="practice" options={practiceOptions} />
        <Stack.Screen name="quiz" options={quizOptions} />
        <Stack.Screen
          name="result"
          options={
            Platform.OS === 'web'
              ? resultOptions
              : {
                  headerLeft: ({ canGoBack }) => (
                    <BackButton onPress={canGoBack ? undefined : leave} />
                  ),
                }
          }
        />
      </Stack>
    </LearnerRoutesContext.Provider>
  );
}
