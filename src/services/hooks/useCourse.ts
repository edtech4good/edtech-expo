import { useEffect, useMemo, useRef, useState } from 'react';
import { useApi } from '../api/ApiContext';
import { useAppDispatch, useAppSelector } from '@/redux';
import {
  CourseActions,
  getCachedCourses,
  getCourses,
  getProfile,
  ListCacheActions,
  SelectionActions,
} from '@/redux/slices';
import { Course } from '@/models';
import _ from 'lodash';
import { failureReason, isGone } from '../api/listFailure';
import { useListState } from './useListState';

export default function useCourse(curriculumId: string) {
  const api = useApi();
  const dispatch = useAppDispatch();
  const ownerId = useAppSelector(getProfile)?.schooluserid ?? null;
  const courses = useAppSelector(getCourses);
  // This learner's saved copy of this curriculum's grades (raw rows).
  const saved = useAppSelector(getCachedCourses(ownerId, curriculumId));
  const sortedCourses = useMemo(
    () => _.sortBy(courses, 'gradename'),
    [courses],
  );
  const [isFetching, setIsFetching] = useState(false);
  const latest = useRef(0);
  // Who is signed in now, read when an answer lands.
  const ownerNow = useRef(ownerId);
  ownerNow.current = ownerId;

  // A request still out when the screen goes away must not write the live list.
  useEffect(
    () => () => {
      latest.current += 1;
    },
    [],
  );

  const fetch = async () => {
    if (!curriculumId) return;
    const mine = ++latest.current;
    // The learner this request is for, fixed now (see useSubject).
    const owner = ownerId;
    // This request is still the latest, for the same learner.
    const isCurrent = () => latest.current === mine && ownerNow.current === owner;
    setFailure(null);
    // Saved copy first; the live slice is not scoped to a learner, so it is
    // replaced by this learner's copy, or emptied when there is none.
    if (saved) dispatch(CourseActions.updateCourse(saved));
    else if (courses?.length) dispatch(CourseActions.updateCourse([]));
    setIsFetching(true);
    try {
      const response = await api.fetchCourses(curriculumId);
      if (isGone(response)) throw response;
      const data = response?.data?.data;
      if (response?.ok === false || !Array.isArray(data)) {
        if (isCurrent()) setFailure(failureReason(response));
        return;
      }
      if (owner) {
        dispatch(ListCacheActions.cacheCourses({ ownerId: owner, curriculumId, rows: data }));
      }
      // A slow answer for a curriculum the screen has left, or a learner who
      // has since signed out, must not fill the list now on screen.
      if (isCurrent()) dispatch(CourseActions.updateCourse(data));
    } catch (error) {
      if (isGone(error)) {
        // The curriculum is no longer this learner's: an old copy is no use.
        if (owner) dispatch(ListCacheActions.forgetCourses({ ownerId: owner, curriculumId }));
        if (isCurrent()) dispatch(CourseActions.updateCourse([]));
      }
      if (isCurrent()) setFailure(failureReason(error));
    } finally {
      if (latest.current === mine) setIsFetching(false);
    }
  };

  // A saved copy, even an empty one, is something to show.
  const { setFailure, unavailable } = useListState(
    !sortedCourses.length && !saved,
    fetch,
  );

  const selectCourse = async (course: Course) => {
    await dispatch(SelectionActions.selectCourse(course));
  };

  const clear = async () => {
    latest.current += 1;
    setIsFetching(false);
    await dispatch(CourseActions.clear());
  };

  return {
    fetch,
    selectCourse,
    clear,
    courses: sortedCourses,
    isFetching,
    unavailable,
  };
}
