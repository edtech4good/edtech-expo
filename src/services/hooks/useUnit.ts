import { useEffect, useRef, useState } from 'react';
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
import { failureReason, isGone } from '../api/listFailure';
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
    if (!gradeId) return;
    const mine = ++latest.current;
    // The learner this request is for, fixed now (see useSubject).
    const owner = ownerId;
    // This request is still the latest, for the same learner.
    const isCurrent = () => latest.current === mine && ownerNow.current === owner;
    setFailure(null);
    // Saved copy first; the live slice is not scoped to a learner, so it is
    // replaced by this learner's copy, or emptied when there is none.
    if (saved) dispatch(UnitActions.updateUnit(saved));
    else if (units?.length) dispatch(UnitActions.updateUnit([]));
    setIsFetching(true);
    try {
      const response = await api.fetchUnits(gradeId);
      if (isGone(response)) throw response;
      const data = response?.data?.data;
      if (response?.ok === false || !Array.isArray(data)) {
        if (isCurrent()) setFailure(failureReason(response));
        return;
      }
      if (owner) {
        dispatch(ListCacheActions.cacheUnits({ ownerId: owner, courseId: gradeId, rows: data }));
      }
      if (isCurrent()) dispatch(UnitActions.updateUnit(data));
    } catch (error) {
      if (isGone(error)) {
        // The grade is no longer this learner's: an old copy is no use.
        if (owner) dispatch(ListCacheActions.forgetUnits({ ownerId: owner, courseId: gradeId }));
        if (isCurrent()) dispatch(UnitActions.updateUnit([]));
      }
      if (isCurrent()) setFailure(failureReason(error));
    } finally {
      if (latest.current === mine) setIsFetching(false);
    }
  };

  // A saved copy, even an empty one, is something to show.
  const { setFailure, unavailable } = useListState(!units?.length && !saved, fetch);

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
