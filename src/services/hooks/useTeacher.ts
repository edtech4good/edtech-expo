import { useCallback, useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/redux';
import { getTeacherChoice, TeacherChoiceActions, teacherKeys } from '@/redux/slices';
import type {
  TeacherClass,
  TeacherClassesAnswer,
  TeacherLearnerAnswer,
  TeacherModuleAnswer,
  TeacherOverviewAnswer,
  TeacherOverviewModule,
  TeacherQuizAnswer,
} from '@/models';
import { defaultModule } from '@/screens/Teacher/logic/modules';
import { useApi } from '../api/ApiContext';
import type { TeacherRequest } from '../teacherFlow';
import useTeacherPage, { type TeacherAnswer } from './useTeacherPage';

/** The teacher's list of classes. */
export function useTeacherClasses(): TeacherAnswer<TeacherClassesAnswer> {
  const api = useApi();
  return useTeacherPage<TeacherClassesAnswer>(teacherKeys.classes, () =>
    api.fetchTeacherClasses(),
  );
}

export interface TeacherClassChoiceState {
  /** The list of classes, for its loading and failure states. */
  answer: TeacherAnswer<TeacherClassesAnswer>;
  classes: TeacherClass[];
  /** The chosen class, else the first one; undefined while there is none. */
  current?: TeacherClass;
  choose: (standardid: string) => void;
}

/** The classes and the one the teacher is looking at. */
export function useTeacherClass(): TeacherClassChoiceState {
  const dispatch = useAppDispatch();
  const answer = useTeacherClasses();
  const { classId } = useAppSelector(getTeacherChoice);
  const classes = answer.data?.classes ?? [];
  const current = classes.find(c => c.standardid === classId) ?? classes[0];
  const choose = useCallback(
    (standardid: string) => {
      dispatch(TeacherChoiceActions.chooseClass(standardid));
    },
    [dispatch],
  );
  return { answer, classes, current, choose };
}

/**
 * An answer about the current class. While there is no class, it carries the
 * states of the list of classes (loading, unavailable), so a page can hand it
 * to TeacherPage as it is; a school with no classes reads as loaded with no
 * data. `refresh` asks for the classes too.
 */
function useOfClass<T extends { asof: string }>(
  build: (standardid: string) => { key: string; request: TeacherRequest } | null,
): TeacherAnswer<T> {
  const { answer: classes, current } = useTeacherClass();
  const built = current ? build(current.standardid) : null;
  const page = useTeacherPage<T>(
    built?.key ?? null,
    built?.request ?? (() => Promise.resolve(undefined)),
  );

  // A 404 can mean the class was removed: read the list again.
  const { refresh: refreshClasses } = classes;
  useEffect(() => {
    if (page.gone) refreshClasses();
  }, [page.gone, refreshClasses]);

  const { refresh: refreshPage } = page;
  const refresh = useCallback(async () => {
    await Promise.all([refreshClasses(), refreshPage()]);
  }, [refreshClasses, refreshPage]);

  if (current) return { ...page, refresh };
  return { ...classes, data: undefined, refresh: classes.refresh };
}

/** My class and Learners: the current class. */
export function useTeacherOverview(): TeacherAnswer<TeacherOverviewAnswer> {
  const api = useApi();
  return useOfClass<TeacherOverviewAnswer>(standardid => ({
    key: teacherKeys.overview(standardid),
    request: () => api.fetchTeacherOverview(standardid),
  }));
}

/**
 * The module the teacher is looking at, among `modules` (the overview's): the
 * chosen one if the class has it, else the one most learners are at now. The
 * choice is kept when the class changes.
 */
export function useTeacherModuleChoice(modules: TeacherOverviewModule[] | undefined): {
  current?: TeacherOverviewModule;
  choose: (levelid: string) => void;
} {
  const dispatch = useAppDispatch();
  const { levelId } = useAppSelector(getTeacherChoice);
  const current = modules?.find(m => m.levelid === levelId) ?? defaultModule(modules);
  const choose = useCallback(
    (levelid: string) => {
      dispatch(TeacherChoiceActions.chooseLevel(levelid));
    },
    [dispatch],
  );
  return { current, choose };
}

/** One learner. No id asks nothing. */
export function useTeacherLearner(
  studentid: string | null | undefined,
): TeacherAnswer<TeacherLearnerAnswer> {
  const api = useApi();
  return useTeacherPage<TeacherLearnerAnswer>(
    studentid ? teacherKeys.learner(studentid) : null,
    () => api.fetchTeacherLearner(studentid as string),
  );
}

/**
 * One module of the current class. No id asks nothing. With a class but no
 * module (the overview still loads, or failed) it is neither loading nor
 * unavailable: the page shows the overview's state then, as Scores does.
 */
export function useTeacherModule(
  levelid: string | null | undefined,
): TeacherAnswer<TeacherModuleAnswer> {
  const api = useApi();
  return useOfClass<TeacherModuleAnswer>(standardid =>
    levelid
      ? {
          key: teacherKeys.module(standardid, levelid),
          request: () => api.fetchTeacherModule(standardid, levelid),
        }
      : null,
  );
}

/**
 * One lesson's quizzes (`id` is the lesson), or a module's own quiz (`id` is
 * the module), for the current class.
 */
export function useTeacherQuiz({
  kind,
  id,
}: {
  kind: 'lesson' | 'module';
  id: string | null | undefined;
}): TeacherAnswer<TeacherQuizAnswer> {
  const api = useApi();
  return useOfClass<TeacherQuizAnswer>(standardid => {
    if (!id) return null;
    return kind === 'lesson'
      ? {
          key: teacherKeys.lesson(standardid, id),
          request: () => api.fetchTeacherLesson(standardid, id),
        }
      : {
          key: teacherKeys.quiz(standardid, id),
          request: () => api.fetchTeacherModuleQuiz(standardid, id),
        };
  });
}
