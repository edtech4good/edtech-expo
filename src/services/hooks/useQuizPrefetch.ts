import { useCallback, useRef } from 'react';
import _ from 'lodash';
import { useFocusEffect } from 'expo-router';
import { useApi } from '../api/ApiContext';
import { useAppDispatch, useAppSelector } from '@/redux';
import { QuizCacheActions, quizCacheKey } from '@/redux/slices/QuizCacheSlice';
import type { QuizCacheKind } from '@/redux/slices/QuizCacheSlice';
import { prefetchQuiz } from '../quizFetch';
import useConnectivity from './useConnectivity';

/**
 * Keeps the quizzes of the screen in view on the device, so a learner who
 * loses the connection can still open them. Runs once each time the screen
 * gains focus while online (and once more if the screen was focused offline
 * and the connection comes back); never while offline; never shows anything,
 * never retries.
 *
 * Known limit: a kept copy is as old as its last fetch. The server scores a
 * result against the quiz's CURRENT questions, so a copy older than an
 * author's edit scores lower than it should until the learner is next online
 * (each online focus refreshes it).
 */
export default function useQuizPrefetch(kind: QuizCacheKind, ids: string[]) {
  const api = useApi();
  const dispatch = useAppDispatch();
  const { isOffline } = useConnectivity();
  const key = ids.filter(Boolean).join(',');
  // What is kept now, read when an answer arrives (not a dependency of the
  // effect): rows equal to the kept ones are not dispatched, so the persisted
  // blob is not rewritten for nothing.
  const kept = useRef<Record<string, unknown> | undefined>(undefined);
  kept.current = useAppSelector(state => state.quizCache?.byKey);

  useFocusEffect(
    useCallback(() => {
      if (isOffline || !key) return;
      const store = {
        cache: (k: QuizCacheKind, id: string, rows: unknown[]) =>
          !_.isEqual(kept.current?.[quizCacheKey(k, id)], rows) &&
          dispatch(QuizCacheActions.cacheQuiz({ kind: k, id, rows: rows as any })),
        drop: (k: QuizCacheKind, id: string) =>
          dispatch(QuizCacheActions.removeCachedQuiz({ kind: k, id })),
      };
      for (const id of key.split(',')) void prefetchQuiz(api, store, kind, id);
    }, [kind, key, isOffline]),
  );
}
