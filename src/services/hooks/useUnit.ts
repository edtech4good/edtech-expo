import { useRef, useState } from 'react';
import { useApi } from '../api/ApiContext';
import { useAppDispatch, useAppSelector } from '@/redux';
import {
  getCachedUnits,
  getProfile,
  getUnits,
  ListCacheActions,
  SelectionActions,
  UnitActions,
} from '@/redux/slices';
import { Unit } from '@/models';
import { failureReason } from '../api/listFailure';
import { useListState } from './useListState';

export default function useUnit(gradeId: string) {
  const api = useApi();
  const dispatch = useAppDispatch();
  const ownerId = useAppSelector(getProfile)?.schooluserid ?? null;
  const units = useAppSelector(getUnits);
  // This learner's saved copy of this grade's modules (raw rows).
  const saved = useAppSelector(getCachedUnits(ownerId, gradeId));
  const [isFetching, setIsFetching] = useState(false);
  const latest = useRef(0);

  const fetch = async () => {
    if (!gradeId) return;
    const mine = ++latest.current;
    setFailure(null);
    // Saved copy first; the live slice is not scoped to a learner, so it is
    // replaced by this learner's copy, or emptied when there is none.
    if (saved) dispatch(UnitActions.updateUnit(saved));
    else if (units?.length) dispatch(UnitActions.updateUnit([]));
    setIsFetching(true);
    try {
      const response = await api.fetchUnits(gradeId);
      const data = response?.data?.data;
      if (response?.ok === false || !Array.isArray(data)) {
        if (latest.current === mine) setFailure(failureReason(response));
        return;
      }
      if (ownerId) {
        dispatch(ListCacheActions.cacheUnits({ ownerId, courseId: gradeId, rows: data }));
      }
      if (latest.current === mine) dispatch(UnitActions.updateUnit(data));
    } catch (error) {
      if (latest.current === mine) setFailure(failureReason(error));
    } finally {
      if (latest.current === mine) setIsFetching(false);
    }
  };

  const { setFailure, unavailable } = useListState(!units?.length, fetch);

  const selectUnit = async (u: Unit) => {
    await dispatch(SelectionActions.selectUnit(u));
  };

  const clear = async () => {
    latest.current += 1;
    setIsFetching(false);
    await dispatch(UnitActions.clear());
  };

  return { fetch, selectUnit, isFetching, units, clear, unavailable };
}
