import { router } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import {
  useTeacherClass,
  useTeacherModule,
  useTeacherModuleChoice,
  useTeacherOverview,
  type TeacherAnswer,
} from '@/services';

import { ClassChoice, ModuleChoice, TeacherPage, usePageFrame } from './parts';
import NoClasses from './scores/NoClasses';
import ScoreRows from './scores/ScoreRows';
import { ScoresSkeleton } from './scores/Skeletons';
import Words from './scores/Words';

/** Which lessons of a module are hard for the class. */
export default function ScoresScreen() {
  const { t } = useTranslation();
  const { wide } = usePageFrame();
  const { answer: classList, classes, current, choose } = useTeacherClass();
  const overview = useTeacherOverview();
  const modules = overview.data?.modules;
  const choice = useTeacherModuleChoice(modules);
  const module = choice.current;
  const lessons = useTeacherModule(module?.levelid);

  // A module that is gone leaves the list of modules too.
  const { refresh: refreshOverview } = overview;
  const { refresh: refreshLessons, gone } = lessons;
  useEffect(() => {
    if (gone) refreshOverview();
  }, [gone, refreshOverview]);
  const refresh = useCallback(async () => {
    await Promise.all([refreshOverview(), refreshLessons()]);
  }, [refreshOverview, refreshLessons]);

  // With a module, the page stands or falls with its lessons; the class's
  // modules stay above them, so that another can be chosen.
  const shown: TeacherAnswer<{ asof: string }> = module ? lessons : overview;
  const kept = shown.stale ? shown : overview.stale ? overview : null;
  const page: TeacherAnswer<{ asof: string }> = {
    ...shown,
    refresh,
    stale: !!shown.data && !!kept,
    savedAt: (kept ?? shown).savedAt,
  };

  return (
    <TeacherPage
      testID="teacher-scores"
      title={t('teacher.nav.scores')}
      answer={page}
      skeleton={<ScoresSkeleton />}
      above={
        <>
          <ClassChoice
            variant="compact"
            classes={classes}
            current={current}
            onChoose={choose}
          />
          {classList.data && classes.length === 0 && <NoClasses />}
          <ModuleChoice modules={modules} current={module} onChoose={choice.choose} />
        </>
      }>
      {() =>
        module && lessons.data ? (
          <ScoreRows
            key={`${current?.standardid}/${module.levelid}`}
            module={lessons.data}
            wide={wide}
            onLesson={lessonid => router.navigate(`/teacher/scores/${lessonid}`)}
            onModuleQuiz={() =>
              router.navigate(`/teacher/scores/module/${module.levelid}`)
            }
          />
        ) : (
          <Words size={15} line={21}>
            {t('teacher.learner.noModules')}
          </Words>
        )
      }
    </TeacherPage>
  );
}
