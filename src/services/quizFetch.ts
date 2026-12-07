import _ from 'lodash';
import type { LessonQuizResource, LevelQuizResource } from '@/models';
import { levelQuizRowsFromResponse } from '@/transforms/LevelQuiz';
import type { QuizCacheKind } from '@/redux/slices/QuizCacheSlice';
import { isNetworkProblem } from './api/networkProblem';

type QuizApi = {
  fetchQuiz: (id: string) => Promise<any>;
  fetchLevelQuiz: (id: string) => Promise<any>;
};

/**
 * One quiz's rows as the server sent them (translations included), in the
 * order the author set. Throws what the API client throws.
 */
export async function fetchQuizRows(
  api: QuizApi,
  kind: QuizCacheKind,
  id: string,
): Promise<Array<LessonQuizResource | LevelQuizResource>> {
  if (kind === 'level') {
    const response = await api.fetchLevelQuiz(id);
    return levelQuizRowsFromResponse(response.data);
  }
  const response = await api.fetchQuiz(id);
  return _.sortBy(
    _.get(response, 'data.data', []),
    'lessonquizquestionorder',
  ) as LessonQuizResource[];
}

/** No answer from the server at all: offline, unreachable, timed out. */
export const isUnreachable = (error: unknown): boolean =>
  isNetworkProblem((error as { problem?: string } | null)?.problem);

/** The server says the quiz does not exist (any more). */
export const isGone = (error: unknown): boolean =>
  (error as { status?: number } | null)?.status === 404;

/**
 * Quietly keeps a quiz's questions on the device: one fetch, written to the
 * cache through `store`. Every failure is swallowed (this runs in the
 * background, with nothing to show); a quiz the server no longer has is
 * dropped from the cache.
 */
export async function prefetchQuiz(
  api: QuizApi,
  store: {
    cache: (kind: QuizCacheKind, id: string, rows: unknown[]) => void;
    drop: (kind: QuizCacheKind, id: string) => void;
  },
  kind: QuizCacheKind,
  id: string,
): Promise<void> {
  try {
    const rows = await fetchQuizRows(api, kind, id);
    if (rows.length > 0) store.cache(kind, id, rows);
    else store.drop(kind, id);
  } catch (error) {
    if (isGone(error)) store.drop(kind, id);
  }
}
