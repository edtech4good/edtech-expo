import { useMemo, useRef, useState } from 'react';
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
import { failureReason } from '../api/listFailure';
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

  const fetch = async () => {
    if (!curriculumId) return;
    const mine = ++latest.current;
    setFailure(null);
    // Saved copy first; the live slice is not scoped to a learner, so it is
    // replaced by this learner's copy, or emptied when there is none.
    if (saved) dispatch(CourseActions.updateCourse(saved));
    else if (courses?.length) dispatch(CourseActions.updateCourse([]));
    setIsFetching(true);
    try {
      const response = await api.fetchCourses(curriculumId);
      const data = response?.data?.data;
      if (response?.ok === false || !Array.isArray(data)) {
        if (latest.current === mine) setFailure(failureReason(response));
        return;
      }
      if (ownerId) {
        dispatch(ListCacheActions.cacheCourses({ ownerId, curriculumId, rows: data }));
      }
      // A slow answer for a curriculum the screen has left must not fill the
      // list of the one it is on now.
      if (latest.current === mine) dispatch(CourseActions.updateCourse(data));
    } catch (error) {
      if (latest.current === mine) setFailure(failureReason(error));
    } finally {
      if (latest.current === mine) setIsFetching(false);
    }
  };

  const { setFailure, unavailable } = useListState(!sortedCourses.length, fetch);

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
