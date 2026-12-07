import { useEffect, useMemo, useRef, useState } from 'react';
import { useApi } from '../api/ApiContext';
import {
  LessonQuizResource,
  LevelQuizResource,
  LevelQuizResult,
  QuizResult,
} from '@/models';
import { submitResult } from '../pendingResults';
import { refreshAwardsAfterResult } from '../awards';
import { saveResultThenAwards } from '../awardsFlow';
import useDesign from './useDesign';
import useConnectivity from './useConnectivity';
import { useAppDispatch, useAppSelector } from '@/redux';
import { getSelectedLanguage } from '@/redux/slices';
import {
  getCachedQuiz,
  QuizCacheActions,
} from '@/redux/slices/QuizCacheSlice';
import { overlayQuestionRows } from '@/transforms/Content';
import { fetchQuizRows, isGone, isUnreachable, quizTiming } from '../quizFetch';

export type QuizKind = 'lesson' | 'level';

/**
 * Where the quiz's questions stand: 'loading' until the first answer;
 * 'ready' with questions (fetched, or the copy kept on the device);
 * 'needsConnection' when nothing is on the device and the server cannot be
 * reached (the first open of a quiz needs a connection); 'unavailable' when
 * the server answered but has no questions for it.
 */
export type QuizLoadStatus =
  | 'loading'
  | 'ready'
  | 'needsConnection'
  | 'unavailable';

/**
 * The quiz behind the quiz screen: a lesson quiz (`quizId` is the
 * lessonquizid) or, with kind 'level', a module quiz (`quizId` is the
 * levelid). The two differ only in the fetch (and its order field) and the
 * queue kind the result is saved under.
 */
export default function useQuiz(quizId: string, kind: QuizKind = 'lesson') {
  const api = useApi();
  const dispatch = useAppDispatch();
  const { isCorporate } = useDesign();
  const { isOffline } = useConnectivity();
  const [isFetching, setIsFetching] = useState(false);
  const [status, setStatus] = useState<QuizLoadStatus>('loading');
  const language = useAppSelector(getSelectedLanguage);
  // The copy kept on the device the last time this quiz was fetched.
  const cached = useAppSelector(getCachedQuiz(kind, quizId));
  // Raw rows (translations included); the screens read the overlay of the
  // interface language over them, so a language switch needs no refetch.
  const [rawQuestions, setQuestions] = useState<
    Array<LessonQuizResource | LevelQuizResource>
  >([]);
  const questions = useMemo(
    () => overlayQuestionRows(rawQuestions, language),
    [rawQuestions, language],
  );
  // The newest fetch() is the one that may write (a stale answer from an
  // earlier quiz id must not overwrite the screen).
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
      return rows && rows.length > 0 ? rows : undefined;
    };
    const show = (rows: Array<LessonQuizResource | LevelQuizResource>) => {
      setQuestions(rows);
      setStatus('ready');
    };
    const drop = () =>
      dispatch(QuizCacheActions.removeCachedQuiz({ kind, id: quizId }));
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
      const request = fetchQuizRows(api, kind, quizId).then(
        rows => ({ rows }),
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
          setIsFetching(false);
        }
        // Detached: fetch() is done, the answer (if it ever comes) only
        // refreshes the cache.
        void request.then(late => {
          if ('rows' in late) {
            if (late.rows.length > 0)
              dispatch(QuizCacheActions.cacheQuiz({ kind, id: quizId, rows: late.rows }));
            else drop();
          } else if (isGone(late.error)) drop();
        });
        return;
      }

      if (!current()) return;
      if ('rows' in first) {
        const rows = first.rows;
        if (rows.length > 0) {
          dispatch(QuizCacheActions.cacheQuiz({ kind, id: quizId, rows }));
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

  // The save is exactly the pre-awards one (enqueue, then flush). Corporate
  // only, and only once the server has accepted it, awards are looked for in
  // the background; that check is never awaited here (awardsFlow).
  const saveResult = (results: QuizResult | LevelQuizResult) =>
    saveResultThenAwards({
      submit: () =>
        submitResult(
          api,
          kind === 'level'
            ? {
                kind: 'levelquiz',
                lessonId: quizId,
                payload: results as LevelQuizResult,
              }
            : {
                kind: 'quiz',
                lessonId: quizId,
                payload: results as QuizResult,
              },
        ),
      enabled: isCorporate,
      startMs: results.starttime,
      afterSynced: startMs => refreshAwardsAfterResult(api, startMs),
    });

  return { fetch, saveResult, isFetching, questions, status };
}
