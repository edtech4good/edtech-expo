import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { store, useAppDispatch, useAppSelector } from '@/redux';
import {
  getProfile,
  getTeacherChoice,
  getTeacherEntry,
  getTeacherSession,
  TeacherPagesActions,
} from '@/redux/slices';
import type { ListUnavailableReason } from '../api/listFailure';
import {
  askTeacher,
  subscribeTeacherStatus,
  teacherStatus,
  teacherStatusId,
  TEACHER_FRESH_MS,
  type TeacherFetchEnv,
  type TeacherRequest,
} from '../teacherFlow';
import { useListState } from './useListState';

/** What a teacher page knows about the answer it shows. */
export interface TeacherAnswer<T> {
  /** What to show: fresh or kept. */
  data?: T;
  /**
   * "Now", for "today" and "n days ago", by the server's time: the answer's
   * `asof` plus the time that has passed on this device since it arrived (none,
   * if the clock was set back since). The device's clock only measures that; its
   * time of day can be wrong. It stands in when there is no answer, or an `asof`
   * that cannot be read.
   */
  now: Date;
  /** Nothing to show yet, and it is being asked for. */
  loading: boolean;
  /** Something is shown, and it is being asked for again. */
  refreshing: boolean;
  /**
   * `data` is from before and it is worth saying so: the last request failed,
   * or it was read from the device and the device has no connection. Not while
   * it is being asked for with a connection: an answer may be a moment away, and
   * the page says how old it is at its foot.
   */
  stale: boolean;
  /**
   * Of a page made of two answers (screens/Teacher/useWithModule): the server's
   * time (`asof`) of the oldest of them that is stale. Absent: `data.asof`.
   */
  keptAsof?: string;
  /** Nothing to show, and why. */
  unavailable: ListUnavailableReason | null;
  /** The server answered 404: there is no such thing any more. */
  gone: boolean;
  /** Ask again, whatever the age of the answer. */
  refresh: () => Promise<void>;
}

const env: TeacherFetchEnv = {
  ownerId: () => getProfile(store.getState())?.schooluserid,
  session: () => getTeacherSession(store.getState()),
  chosenClassId: () => getTeacherChoice(store.getState()).classId,
  dispatch: action => store.dispatch(action as Parameters<typeof store.dispatch>[0]),
  now: () => Date.now(),
};

/**
 * One teacher page's answer, kept under `key` (redux/slices/TeacherPagesSlice,
 * `teacherKeys`). What is kept shows at once. It is asked for again when the
 * page is looked at again (it gets focus, or has it while the app or the
 * browser tab comes back to the front) and the answer is older than
 * TEACHER_FRESH_MS (or the last request failed, or it has not been answered
 * since the app started), when the key changes, when
 * the connection comes back, and on `refresh()`. `key` null asks nothing.
 * `request` may change every render; the latest is used.
 */
export default function useTeacherPage<T extends { asof: string }>(
  key: string | null,
  request: TeacherRequest,
): TeacherAnswer<T> {
  const dispatch = useAppDispatch();
  const ownerId = useAppSelector(getProfile)?.schooluserid;
  const session = useAppSelector(getTeacherSession);
  const entry = useAppSelector(getTeacherEntry(ownerId, key));
  const id = key && ownerId ? teacherStatusId(session, ownerId, key) : null;
  const getStatus = () => teacherStatus(id);
  const status = useSyncExternalStore(subscribeTeacherStatus, getStatus, getStatus);

  const latest = useRef({ key, request });
  latest.current = { key, request };
  const refresh = useCallback((): Promise<void> => {
    const now = latest.current;
    return now.key ? askTeacher(env, now.key, now.request) : Promise.resolve();
  }, []);

  const shownKey = useRef<string>();
  const lookedAt = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!key || !ownerId || !id) return;
      lookedAt.current = true;
      const changed = shownKey.current !== undefined && shownKey.current !== key;
      shownKey.current = key;
      // What opening the page and coming back to it both do.
      const askIfDue = () => {
        const kept = getTeacherEntry(ownerId, key)(store.getState());
        const { failure, gone } = teacherStatus(id);
        const age = kept ? Date.now() - kept.savedAt : 0;
        // A negative age: the device's clock was set back.
        if (!kept || kept.restored || failure || gone || age > TEACHER_FRESH_MS || age < 0) {
          refresh();
        }
      };
      if (changed) refresh();
      else askIfDue();
      if (getTeacherEntry(ownerId, key)(store.getState())) {
        dispatch(TeacherPagesActions.touch({ ownerId, key }));
      }
      // On the web this is the browser tab becoming visible.
      const front = AppState.addEventListener('change', state => {
        if (state === 'active') askIfDue();
      });
      return () => {
        lookedAt.current = false;
        front?.remove();
      };
    }, [id, key, ownerId, dispatch, refresh]),
  );

  // An answer can be taken away while its page is looked at (a class that is
  // gone): it is asked for again. A page not looked at asks when it is.
  const hasEntry = !!entry;
  const heldFor = useRef<string | null>(null);
  useEffect(() => {
    const taken = !hasEntry && heldFor.current === id;
    heldFor.current = hasEntry ? id : null;
    if (taken && lookedAt.current && !teacherStatus(id).gone) refresh();
  }, [hasEntry, id, refresh]);

  // Asks again when the connection comes back.
  const { isOffline } = useListState(false, refresh);

  const data = entry?.data as T | undefined;
  const unavailable: ListUnavailableReason | null =
    !key || data
      ? null
      : status.gone
        ? 'unavailable'
        : isOffline
          ? 'needsConnection'
          : status.asking
            ? null
            : status.failure;

  const device = Date.now();
  const asof = data ? Date.parse(data.asof) : NaN;
  const now = new Date(
    entry && Number.isFinite(asof) ? asof + Math.max(0, device - entry.savedAt) : device,
  );

  return {
    data,
    now,
    loading: !!key && !data && !unavailable,
    refreshing: !!data && status.asking,
    stale: !!data && (!!status.failure || (isOffline && !!entry?.restored)),
    unavailable,
    gone: !data && status.gone,
    refresh,
  };
}
