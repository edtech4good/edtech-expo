import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useLayoutEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { useTeacherClass, useTeacherQuiz } from '@/services';

import { TeacherPage, usePageFrame } from './parts';
import { lessonPreview, moduleQuizPreview, questionPreview } from './preview/addresses';
import NoClasses from './scores/NoClasses';
import QuizView from './scores/QuizView';
import { QuizSkeleton } from './scores/Skeletons';
import { useTeacherBack } from './TeacherBackButton';

/** A lesson's quiz results, or those of a module's own quiz. */
export default function QuizScoresScreen({ kind }: { kind: 'lesson' | 'module' }) {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ lessonid?: string; levelid?: string }>();
  const id = kind === 'lesson' ? params.lessonid : params.levelid;
  const { answer: classList, classes, current } = useTeacherClass();
  const answer = useTeacherQuiz({ kind, id });
  const { wide } = usePageFrame();
  const { back } = useTeacherBack('/teacher/scores');

  const lesson = answer.data?.lesson;
  const title =
    kind === 'module'
      ? t('screen.level.moduleQuiz.chip')
      : lesson
        ? t('screen.level.lessonChip', { n: lesson.lessonorder })
        : t('teacher.nav.scores');
  const navigation = useNavigation();
  // Before the page is painted: no frame has one lesson under another's name.
  useLayoutEffect(() => {
    navigation.setOptions({ title });
  }, [navigation, title]);

  return (
    <TeacherPage
      // The navigator keeps one page and changes its parameters: another
      // lesson or class starts at the top, with nothing chosen.
      key={`${current?.standardid}/${id}`}
      testID="teacher-quiz-scores"
      title={title}
      hasHeader
      answer={answer}
      onBack={back}
      skeleton={<QuizSkeleton />}
      above={classList.data && classes.length === 0 && <NoClasses />}>
      {data => (
        <QuizView
          answer={data}
          wide={wide}
          onLearner={studentid => router.navigate(`/teacher/learners/${studentid}`)}
          onPreview={() => {
            if (data.lesson) router.navigate(lessonPreview(data.lesson.lessonid));
            else router.navigate(moduleQuizPreview(data.level.levelid));
          }}
          onQuestion={(quiz, questionid, quizName) => {
            if (data.lesson && quiz.lessonquizid)
              router.navigate(
                questionPreview({
                  lessonid: data.lesson.lessonid,
                  lessonquizid: quiz.lessonquizid,
                  name: quizName,
                  start: questionid,
                }),
              );
            else router.navigate(moduleQuizPreview(data.level.levelid, questionid));
          }}
        />
      )}
    </TeacherPage>
  );
}
