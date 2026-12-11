import { useRef, useState } from 'react';
import { useApi } from '../api/ApiContext';
import { useAppDispatch, useAppSelector } from '@/redux';
import {
  getCachedSubjects,
  getProfile,
  getSubjects,
  ListCacheActions,
  SelectionActions,
  SubjectActions,
} from '@/redux/slices';
import { Subject } from '@/models';
import { failureReason } from '../api/listFailure';
import { useListState } from './useListState';

export default function useSubject() {
  const dispatch = useAppDispatch();
  const api = useApi();
  const profile = useAppSelector(getProfile);
  const ownerId = profile?.schooluserid ?? null;
  const subjects = useAppSelector(getSubjects);
  // This learner's saved copy (raw rows; the live slice overlays the language).
  const saved = useAppSelector(getCachedSubjects(ownerId));
  const [isFetching, setIsFetching] = useState(false);
  const latest = useRef(0);

  const fetch = async () => {
    const mine = ++latest.current;
    setFailure(null);
    // Show this learner's saved copy first. The live slice is not scoped to a
    // learner, so what it holds is replaced by this learner's copy, or
    // emptied when there is none, never left for another learner to see.
    if (saved) dispatch(SubjectActions.updateSubject(saved));
    else if (subjects?.length) dispatch(SubjectActions.updateSubject([]));
    setIsFetching(true);
    try {
      const response = await api.fetchSubjects();
      const data = response?.data?.data;
      if (response?.ok === false || !Array.isArray(data)) {
        // Keep what is shown.
        if (latest.current === mine) setFailure(failureReason(response));
        return;
      }
      dispatch(SubjectActions.updateSubject(data));
      if (ownerId) dispatch(ListCacheActions.cacheSubjects({ ownerId, rows: data }));
    } catch (error) {
      if (latest.current === mine) setFailure(failureReason(error));
    } finally {
      setIsFetching(false);
    }
  };

  const { setFailure, unavailable } = useListState(!subjects?.length, fetch);

  const fetchProgress = async (curId: string) => {
    const baselinePass = await api.fetchBaselineCurriculum({
      curriculumid: curId,
      schoolname: profile?.schoolname ?? '',
      studentid: profile?.schooluserid ?? '',
      baselineDateTime: new Date().getTime().toString(),
    });

    // const progress = await api.trashStudentProgress();
  };

  const selectSubject = async (cur: Subject) => {
    await dispatch(SelectionActions.selectSubject(cur));
  };

  return {
    fetch,
    fetchProgress,
    isFetching,
    subjects,
    selectSubject,
    /** Set when the list is empty and cannot be had: the reason to show. */
    unavailable,
  };
}
