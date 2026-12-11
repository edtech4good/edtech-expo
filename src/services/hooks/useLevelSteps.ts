import { useCallback, useEffect, useRef } from 'react';
import { useFocusEffect } from 'expo-router';
import { useApi } from '../api/ApiContext';
import { useAppDispatch, useAppSelector } from '@/redux';
import {
  ActivityProgressActions,
  ActivityProgressEntry,
  getActivityProgressByUser,
  getLevelStepsStructure,
  getPendingResults,
  getProfile,
  LevelStepsActions,
} from '@/redux/slices';
import type { LessonStepDotsProps, StepInfo } from '@/components/ui';
import {
  hasQueuedModuleQuiz,
  isLessonQuizUnsynced,
  isModuleQuizUnsynced,
  moduleQuizDisplay,
  type ModuleQuizState,
} from '@/screens/LevelSelection/moduleQuiz';

type LessonSteps = LessonStepDotsProps['steps'];

function stepInfoFor(
  ids: string[],
  entries: Record<string, ActivityProgressEntry | undefined>,
): StepInfo {
  const total = ids.length;
  if (total === 0) return { state: 'todo', done: 0, total: 0 };

  const doneCount = ids.filter(id => entries[id]?.status === 'done').length;
  if (doneCount === total) return { state: 'done', done: doneCount, total };

  const anyStarted = ids.some(
    id => entries[id]?.status === 'done' || entries[id]?.status === 'inProgress',
  );
  return { state: anyStarted ? 'current' : 'todo', done: doneCount, total };
}

/**
 * Real per-step (Learning/Practice/Quiz) dot state for every lesson in a
 * level, backed by `lesson/level/:levelid/steps`. Structure (which item ids
 * belong to which lesson) is cached offline in the persisted `levelSteps`
 * slice, keyed by levelid; item statuses are merged into the existing
 * `activityProgress` slice (same store the Lesson screen's
 * useActivityProgress reads/writes), so an offline practice/quiz/video
 * completion recorded there shows up here too without waiting on a fetch.
 *
 * Fetches on mount + every screen focus, and fails silently (offline) like
 * useActivityProgress — whatever structure/status is already cached keeps
 * rendering. `stepsFor` returns `undefined` for a lesson whose structure
 * hasn't been cached yet (first load, offline, before any fetch has
 * succeeded); callers should fall back to an estimate in that case.
 *
 * `moduleQuiz` is the module's own quiz (null when it has none, or before the
 * structure is cached): its presence and question count come from the cached
 * structure, its status and best score from the same activityProgress store
 * (keyed by the levelid), and `unsynced` from the offline queue.
 */
export default function useLevelSteps(levelId: string) {
  const api = useApi();
  const dispatch = useAppDispatch();
  const userId = useAppSelector(getProfile)?.schooluserid ?? null;
  const structure = useAppSelector(getLevelStepsStructure(levelId));
  const byUser = useAppSelector(getActivityProgressByUser);
  const entries = (userId && byUser[userId]) || {};
  const pendingResults = useAppSelector(getPendingResults);

  const levelEntry = levelId ? entries[levelId] : undefined;
  const syncSeq = levelEntry?.syncSeq ?? 0;
  const awaitingSync = levelEntry?.awaitingSync === true;
  const seqRef = useRef(syncSeq);
  seqRef.current = syncSeq;

  const fetchLevelSteps = useCallback(async () => {
    if (!levelId || !userId) return;
    // Noted before the request: an answer only reflects what the server had
    // by then (see ActivityProgressEntry.syncSeq).
    const seenSyncSeq = seqRef.current;
    try {
      const response = await api.fetchLevelSteps(levelId);
      const data = response.data?.data;
      if (response.ok && data) {
        dispatch(LevelStepsActions.cacheLevelSteps(data));
        dispatch(
          ActivityProgressActions.mergeServerLevel({ userId, response: data, seenSyncSeq }),
        );
      }
    } catch {
      // Offline or the endpoint is unreachable — whatever structure/status
      // is already cached (if any) keeps rendering.
    }
  }, [api, dispatch, levelId, userId]);

  useFocusEffect(
    useCallback(() => {
      fetchLevelSteps();
    }, [fetchLevelSteps]),
  );

  // A module quiz result leaving the queue while this screen is mounted (the
  // sync counter moved and nothing is awaiting a sync):
  // fetch once so the server's own value replaces the local one. (A screen
  // that is not mounted fetches on its next focus.) The first value seen is
  // not a change, so mounting never adds a second fetch.
  const seenSeq = useRef(syncSeq);
  useEffect(() => {
    if (syncSeq === seenSeq.current) return;
    seenSeq.current = syncSeq;
    if (!awaitingSync) fetchLevelSteps();
  }, [syncSeq, awaitingSync, fetchLevelSteps]);

  const stepsFor = useCallback(
    (lessonid: string): LessonSteps | undefined => {
      const lessonStructure = structure?.lessons[lessonid];
      if (!lessonStructure) return undefined;
      return {
        learning: stepInfoFor(lessonStructure.learningIds, entries),
        practice: stepInfoFor(lessonStructure.practiceIds, entries),
        quiz: stepInfoFor(lessonStructure.quizIds, entries),
      };
    },
    [structure, entries],
  );

  // A lesson whose quiz is done on this device, its result still queued for
  // this learner (the module screen's amber "saved, not sent" badge).
  const lessonQuizUnsyncedFor = useCallback(
    (lessonid: string): boolean => {
      const quizIds = structure?.lessons[lessonid]?.quizIds;
      if (!quizIds || quizIds.length === 0) return false;
      return isLessonQuizUnsynced(
        pendingResults,
        quizIds,
        userId,
        quizId => entries[quizId]?.status,
      );
    },
    [structure, entries, pendingResults, userId],
  );

  const levelQuizEntry = levelId ? entries[levelId] : undefined;
  const shown = moduleQuizDisplay(
    levelQuizEntry,
    hasQueuedModuleQuiz(pendingResults, levelId, userId),
  );
  const moduleQuiz: ModuleQuizState | null = structure?.levelQuiz
    ? {
        questionCount: structure.levelQuiz.questionCount,
        status: shown.status,
        bestPercentage: shown.bestPercentage,
        unsynced: isModuleQuizUnsynced(
          pendingResults,
          levelId,
          userId,
          shown.status,
        ),
      }
    : null;

  return {
    fetchLevelSteps,
    stepsFor,
    lessonQuizUnsyncedFor,
    moduleQuiz,
  };
}
