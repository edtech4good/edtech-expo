import { useEffect, useMemo, useRef, useState } from 'react';
import { useApi } from '../api/ApiContext';
import useConnectivity from './useConnectivity';
import { useAppDispatch, useAppSelector } from '@/redux';
import { getSelectedLanguage } from '@/redux/slices';
import {
  cacheActionsFor,
  getCachedQuiz,
} from '@/redux/slices/QuizCacheSlice';
import type { QuizCacheKind, QuizCacheRow } from '@/redux/slices/QuizCacheSlice';
import { overlayQuestionRows } from '@/transforms/Content';
import { fetchQuizRows, isGone, isUnreachable, quizTiming } from '../quizFetch';
import { prefetchQuestionPictures } from '../questionPictures';

/**
 * Where a set of questions stands: 'loading' until the first answer;
 * 'ready' with questions (fetched, or the copy kept on the device);
 * 'needsConnection' when nothing is on the device and the server cannot be
 * reached (the first open needs a connection); 'unavailable' when the server
 * answered but has no questions for it.
 */
export type QuizLoadStatus =
  | 'loading'
  | 'ready'
  | 'needsConnection'
  | 'unavailable';

/**
 * The questions behind a quiz or a practice screen: fetched from the server,
 * kept on the device on every success, and read back from that copy when the
 * server cannot be reached. `kind` says which endpoint and which cache entry
 * (lesson quiz, module quiz, practice); the three differ only in that.
 *
 * Offline (or the connection going away, or a slow server while a copy is in
 * hand) settles on the copy, or on 'needsConnection' with none. A 404 or an
 * answer with no questions drops the copy and says 'unavailable'. Nothing here
 * throws.
 */
export default function useCachedQuestions<Row extends QuizCacheRow>(
  id: string,
  kind: QuizCacheKind,
) {
  const api = useApi();
  const dispatch = useAppDispatch();
  const { isOffline } = useConnectivity();
  const [isFetching, setIsFetching] = useState(false);
  const [status, setStatus] = useState<QuizLoadStatus>('loading');
  const language = useAppSelector(getSelectedLanguage);
  // The copy kept on the device the last time these questions were fetched.
  const cached = useAppSelector(getCachedQuiz(kind, id));
  // Raw rows (translations included); the screens read the overlay of the
  // interface language over them, so a language switch needs no refetch.
  const [rawQuestions, setQuestions] = useState<Row[]>([]);
  const questions = useMemo(
    () => overlayQuestionRows(rawQuestions as any[], language) as Row[],
    [rawQuestions, language],
  );
  // The newest fetch() is the one that may write (a stale answer from an
  // earlier id must not overwrite the screen).
  const latest = useRef(0);
  // fetch() is called from an effect that keeps the first render's closure,
  // and on a phone connectivity is only learnt after that render. So the
  // signal is read through a ref, and a change while a fetch waits wakes it.
  const offlineRef = useRef(isOffline);
  offlineRef.current = isOffline;
  const cachedRef = useRef(cached);
  cachedRef.current = cached;
  const wakers = useRef(new Set<() => void>());
  useEffect(() => {
    if (isOffline) wakers.current.forEach(wake => wake());
  }, [isOffline]);

  const fetch = async () => {
    const mine = ++latest.current;
    const current = () => latest.current === mine;
    const copy = () => {
      const rows = cachedRef.current;
      return rows && rows.length > 0 ? (rows as Row[]) : undefined;
    };
    const show = (rows: Row[]) => {
      setQuestions(rows);
      setStatus('ready');
    };
    const drop = () => dispatch(cacheActionsFor(kind).removeCachedQuiz({ kind, id }));
    const keep = (rows: Row[]) => {
      dispatch(cacheActionsFor(kind).cacheQuiz({ kind, id, rows }));
      // The pictures too, quietly (online: a fetch just answered).
      void prefetchQuestionPictures(rows);
    };
    setIsFetching(true);
    setStatus('loading');
    try {
      if (offlineRef.current) {
        // Offline: no request to fail. Use the copy kept on the device.
        const kept = copy();
        if (kept) show(kept);
        else setStatus('needsConnection');
        return;
      }

      // The request, and the other things that can settle the screen first:
      // the connection going away, and (with a copy in hand) a slow server.
      type Early = 'offline' | 'slow';
      let timer: ReturnType<typeof setTimeout> | undefined;
      let wake: (() => void) | undefined;
      const early = new Promise<Early>(resolve => {
        wake = () => resolve('offline');
        wakers.current.add(wake);
        if (copy())
          timer = setTimeout(() => resolve('slow'), quizTiming.copyRaceMs);
      });
      const request = fetchQuizRows(api, kind, id).then(
        rows => ({ rows: rows as Row[] }),
        error => ({ error }),
      );
      const first = await Promise.race([request, early]);
      if (timer) clearTimeout(timer);
      if (wake) wakers.current.delete(wake);

      if (first === 'offline' || first === 'slow') {
        // Settled without the server: the copy, or "needs a connection".
        // The request is left to finish; its answer only refreshes the cache.
        if (current()) {
          const kept = copy();
          if (kept) show(kept);
          else setStatus('needsConnection');
        }
        // Detached: fetch() is done, the answer (if it ever comes) only
        // refreshes the cache.
        void request.then(late => {
          if ('rows' in late) {
            if (late.rows.length > 0) keep(late.rows);
            else drop();
          } else if (isGone(late.error)) drop();
        });
        return;
      }

      if (!current()) return;
      if ('rows' in first) {
        const rows = first.rows;
        if (rows.length > 0) {
          keep(rows);
          show(rows);
        } else {
          // The server holds no questions for it: an old copy must not be offered.
          drop();
          setQuestions([]);
          setStatus('unavailable');
        }
      } else if (isGone(first.error)) {
        drop();
        setQuestions([]);
        setStatus('unavailable');
      } else if (copy()) {
        // Unreachable, or any other failure: the copy on the device still works.
        show(copy()!);
      } else {
        setStatus(isUnreachable(first.error) ? 'needsConnection' : 'unavailable');
      }
    } finally {
      if (current()) setIsFetching(false);
    }
  };

  return { fetch, isFetching, questions, status };
}
