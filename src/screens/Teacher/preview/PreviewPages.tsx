/**
 * The pages of the preview: the learner's screens under the strip. A page that
 * needs a chosen video, practice or quiz and has none (opened by its address)
 * goes to the lesson's page.
 */
import { Redirect, useGlobalSearchParams, useLocalSearchParams } from 'expo-router';
import { ReactNode, useEffect } from 'react';

import OfflineBannerFrame from '@/components/ui/OfflineBannerFrame';
import type { LessonLearning, LessonPractice, LessonQuiz } from '@/models';
import { useAppDispatch, useAppSelector } from '@/redux';
import { getResult, getSelectedModule, SelectionActions } from '@/redux/slices';
import Leave from '@/screens/Leave';
import { useLearnerRoutes, withParams } from '@/screens/learnerRoutes';
import LessonScreen from '@/screens/Lesson/LessonScreen';
import LessonSelectionScreen from '@/screens/LessonSelection/LessonSelectionScreen';
import PracticeScreen from '@/screens/Practice/PracticeScreen';
import QuizScreen from '@/screens/Quiz/QuizScreen';
import ResultScreen from '@/screens/Result/ResultScreen';

import { NoteLessonFailure } from './lessonFailure';
import PreviewStrip from './PreviewStrip';

function Frame({ children, safeAreaTop }: { children: ReactNode; safeAreaTop?: boolean }) {
  return (
    <OfflineBannerFrame
      safeAreaTop={safeAreaTop}
      below={topInset => <PreviewStrip topInset={topInset} />}>
      {children}
    </OfflineBannerFrame>
  );
}

type Chosen = Partial<LessonLearning & LessonPractice & LessonQuiz> | undefined;

function useChosen() {
  return useAppSelector(getSelectedModule) as Chosen;
}

function ToLesson() {
  const { lessons } = useLearnerRoutes();
  return <Redirect href={withParams(lessons)} />;
}

export function PreviewLesson() {
  const { lessonid } = useLocalSearchParams<{ lessonid?: string }>();
  return (
    <Frame>
      <NoteLessonFailure lessonid={lessonid}>
        <LessonSelectionScreen />
      </NoteLessonFailure>
    </Frame>
  );
}

export function PreviewVideo() {
  if (!useChosen()?.lessonlearningid) return <ToLesson />;
  return (
    <Frame safeAreaTop>
      <LessonScreen />
    </Frame>
  );
}

export function PreviewPractice() {
  if (!useChosen()?.lessonpracticeid) return <ToLesson />;
  return (
    <Frame>
      <PracticeScreen />
    </Frame>
  );
}

export function PreviewQuiz() {
  // A quiz named in the address is chosen here; one opened from the lesson's
  // list already is.
  const { kind, lessonquizid, name } = useLocalSearchParams<{
    kind?: string;
    lessonquizid?: string;
    name?: string;
  }>();
  const chosen = useChosen()?.lessonquizid;
  const dispatch = useAppDispatch();
  const wanted = kind === 'level' ? undefined : lessonquizid;
  useEffect(() => {
    if (wanted && wanted !== chosen)
      dispatch(
        SelectionActions.selectModule({ lessonquizid: wanted, lessonquizname: name }),
      );
  }, [wanted, chosen, name, dispatch]);
  if (wanted && wanted !== chosen) return null;
  if (kind !== 'level' && !chosen) return <ToLesson />;
  return (
    <Frame>
      <QuizScreen />
    </Frame>
  );
}

export function PreviewResult() {
  // Opened by its address (a reload) there is no result to show.
  const { maxScore } = useAppSelector(getResult);
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  // Leaving is the layout's, which reads the address for the whole app.
  const whole = useGlobalSearchParams<{ kind?: string }>();
  const { leave } = useLearnerRoutes();
  if (!maxScore) {
    // A module's quiz has no lesson to go to. Right after a reload the app's
    // address is not yet this page's: leaving then would not know the module.
    if (kind === 'level' && leave)
      return whole.kind === kind ? <Leave leave={leave} /> : null;
    return <ToLesson />;
  }
  return (
    <Frame>
      <ResultScreen />
    </Frame>
  );
}
