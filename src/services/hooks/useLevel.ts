import { useAppDispatch, useAppSelector } from '@/redux';
import { useApi } from '../api/ApiContext';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  getCachedLevel,
  getLevel,
  getProfile,
  getSelectedLanguage,
  LevelActions,
  ListCacheActions,
  SelectionActions,
} from '@/redux/slices';
import { Lesson, Level } from '@/models';
import _ from 'lodash';
import { failureReason, isGone } from '../api/listFailure';
import { useListState } from './useListState';
import { overlayLesson, overlayOne, overlayUnit } from '@/transforms/Content';

export default function useLevel(unitId: string) {
  const api = useApi();
  const dispatch = useAppDispatch();
  const ownerId = useAppSelector(getProfile)?.schooluserid ?? null;
  const { level, lessons, loadedLevelId } = useAppSelector(getLevel);
  // This learner's saved copy of this module's lessons (raw rows, with the
  // lesson status as last seen).
  const saved = useAppSelector(getCachedLevel(ownerId, unitId));
  const language = useAppSelector(getSelectedLanguage);
  // Until this module's lessons are in the live slice, this learner's saved
  // copy is what the screen reads, so it draws on its very first render (the
  // fetch below puts the same copy in the slice from an effect, one render
  // too late to keep the screen from flashing "0 of 0 lessons").
  const fromSaved = saved && loadedLevelId !== unitId ? saved : undefined;
  const savedLessons = useMemo(
    () => (fromSaved ? (fromSaved.lesson ?? []).map(l => overlayLesson(l, language)) : undefined),
    [fromSaved, language],
  );
  const savedLevel = useMemo(
    () => (fromSaved ? overlayOne(overlayUnit, fromSaved.level, language) : undefined),
    [fromSaved, language],
  );
  const [isFetching, setIsFetching] = useState(false);
  const latest = useRef(0);
  // Who is signed in now, read when an answer lands.
  const ownerNow = useRef(ownerId);
  ownerNow.current = ownerId;
  // The module whose lessons THIS screen put in the live slice.
  const loadedHere = useRef<string | null>(null);

  // A request still out when the screen goes away must not write the live lessons.
  useEffect(
    () => () => {
      latest.current += 1;
    },
    [],
  );

  const fetch = async (isActive: () => boolean = () => true) => {
    if (!unitId) return;
    const mine = ++latest.current;
    // The learner this request is for, fixed now (see useSubject).
    const owner = ownerId;
    // This request is still the latest, for the same learner.
    const isCurrent = () => latest.current === mine && ownerNow.current === owner;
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
      if (isGone(response)) throw response;
      // A network failure (e.g. offline, returning from a lesson) gives
      // apisauce `ok: false` and `data: undefined` — bail out before dispatch
      // so `updateLevel` never throws on `undefined`, and leave the on-screen
      // list as it was rather than blanking it.
      const data = response?.data?.data as Level | undefined;
      if (response?.ok === false || !data || !Array.isArray(data.lesson)) {
        if (isCurrent() && isActive()) setFailure(failureReason(response));
        return;
      }
      if (owner) {
        dispatch(ListCacheActions.cacheLevel({ ownerId: owner, unitId, level: data }));
      }
      // A slow response can land after the screen lost focus (`clear()` ran)
      // or after the user opened a different level — guard against
      // repopulating the slice with a stale level's lessons.
      if (!isActive() || !isCurrent()) return;
      await dispatch(LevelActions.updateLevel(data));
      // The lessons of this level are now known, whatever `level` says.
      await dispatch(LevelActions.lessonsLoaded(unitId));
      loadedHere.current = unitId;
    } catch (error) {
      if (isGone(error)) {
        // The module is no longer this learner's (not assigned, switched off):
        // an old copy is no use.
        if (owner) dispatch(ListCacheActions.forgetLevel({ ownerId: owner, unitId }));
        if (isCurrent() && isActive()) {
          loadedHere.current = null;
          await dispatch(LevelActions.clear());
        }
      }
      if (isCurrent() && isActive()) setFailure(failureReason(error));
    } finally {
      setIsFetching(false);
    }
  };

  // The lessons of this module are known (fetched now, or saved earlier).
  const lessonsKnown = !!unitId && loadedLevelId === unitId;
  // A saved copy is something to show, so the lessons are not "unknown" then.
  const { setFailure, unavailable } = useListState(!lessonsKnown && !saved, fetch);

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
    level: fromSaved ? savedLevel : level,
    /** The levelid the held lessons belong to (undefined until a fetch lands; a saved copy counts). */
    lessonsLoadedFor: fromSaved ? unitId : loadedLevelId,
    lessons: _.sortBy(fromSaved ? savedLessons : lessons, 'lessonorder'),
    /** Set when the module's lessons are unknown and cannot be had: the reason to show. */
    unavailable,
  };
}
