import { useAppDispatch, useAppSelector } from '@/redux';
import { useApi } from '../api/ApiContext';
import { useRef, useState } from 'react';
import {
  getCachedLevel,
  getLevel,
  getProfile,
  LevelActions,
  ListCacheActions,
  SelectionActions,
} from '@/redux/slices';
import { Lesson, Level } from '@/models';
import _ from 'lodash';
import { failureReason } from '../api/listFailure';
import { useListState } from './useListState';

export default function useLevel(unitId: string) {
  const api = useApi();
  const dispatch = useAppDispatch();
  const ownerId = useAppSelector(getProfile)?.schooluserid ?? null;
  const { level, lessons, loadedLevelId } = useAppSelector(getLevel);
  // This learner's saved copy of this module's lessons (raw rows, with the
  // lesson status as last seen).
  const saved = useAppSelector(getCachedLevel(ownerId, unitId));
  const [isFetching, setIsFetching] = useState(false);
  const latest = useRef(0);
  // The module whose lessons THIS screen put in the live slice.
  const loadedHere = useRef<string | null>(null);

  const fetch = async (isActive: () => boolean = () => true) => {
    if (!unitId) return;
    const mine = ++latest.current;
    setFailure(null);
    setIsFetching(true);
    // Saved copy first, unless this screen already loaded this module's
    // lessons itself. A saved module's lessons are known lessons, so they count as
    // loaded (module quizzes read that: an empty list is not "all done").
    if (saved && isActive() && (loadedLevelId !== unitId || loadedHere.current !== unitId)) {
      dispatch(LevelActions.updateLevel(saved));
      dispatch(LevelActions.lessonsLoaded(unitId));
      loadedHere.current = unitId;
    } else if (!saved && loadedLevelId === unitId && loadedHere.current !== unitId) {
      // The live slice is not scoped to a learner: lessons this screen did
      // not load itself and this learner has no saved copy of are not theirs.
      await dispatch(LevelActions.clear());
    }
    try {
      const response = await api.fetchLevels(unitId);
      // A network failure (e.g. offline, returning from a lesson) gives
      // apisauce `ok: false` and `data: undefined` — bail out before dispatch
      // so `updateLevel` never throws on `undefined`, and leave the on-screen
      // list as it was rather than blanking it.
      const data = response?.data?.data as Level | undefined;
      if (response?.ok === false || !data || !Array.isArray(data.lesson)) {
        if (latest.current === mine && isActive()) setFailure(failureReason(response));
        return;
      }
      if (ownerId) {
        dispatch(ListCacheActions.cacheLevel({ ownerId, unitId, level: data }));
      }
      // A slow response can land after the screen lost focus (`clear()` ran)
      // or after the user opened a different level — guard against
      // repopulating the slice with a stale level's lessons.
      if (!isActive()) return;
      await dispatch(LevelActions.updateLevel(data));
      // The lessons of this level are now known, whatever `level` says.
      await dispatch(LevelActions.lessonsLoaded(unitId));
      loadedHere.current = unitId;
    } catch (error) {
      if (latest.current === mine && isActive()) setFailure(failureReason(error));
    } finally {
      setIsFetching(false);
    }
  };

  // The lessons of this module are known (fetched now, or saved earlier).
  const lessonsKnown = !!unitId && loadedLevelId === unitId;
  const { setFailure, unavailable } = useListState(!lessonsKnown, fetch);

  const selectLesson = async (lesson: Lesson) => {
    await dispatch(SelectionActions.selectLesson(lesson));
  };

  const clear = async () => {
    latest.current += 1;
    loadedHere.current = null;
    await dispatch(LevelActions.clear());
  };

  return {
    fetch,
    clear,
    selectLesson,
    isFetching,
    level,
    /** The levelid the held lessons belong to (undefined until a fetch lands). */
    lessonsLoadedFor: loadedLevelId,
    lessons: _.sortBy(lessons, 'lessonorder'),
    /** Set when the module's lessons are unknown and cannot be had: the reason to show. */
    unavailable,
  };
}
