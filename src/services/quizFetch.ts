import _ from 'lodash';
import type {
  LessonPracticeResource,
  LessonQuizResource,
  LevelQuizResource,
} from '@/models';
import { levelQuizRowsFromResponse } from '@/transforms/LevelQuiz';
import type { QuizCacheKind } from '@/redux/slices/QuizCacheSlice';
import { isNetworkProblem } from './api/networkProblem';
import { prefetchQuestionPictures } from './questionPictures';

/**
 * How long the quiz screen waits on the server when it already holds a copy
 * of the quiz before it shows the copy (the request keeps going and only
 * refreshes the cache; it never swaps questions on screen). The request
 * itself gives up after 10 s (Api.QUIZ_REQUEST_TIMEOUT_LENGTH). A plain
 * object so a test can shorten it.
 */
export const quizTiming = { copyRaceMs: 5000 };

type QuizApi = {
  fetchQuiz: (id: string) => Promise<any>;
  fetchLevelQuiz: (id: string) => Promise<any>;
  fetchPractice?: (id: string) => Promise<any>;
};

/**
 * One quiz's (or practice's) rows as the server sent them (translations included), in the
 * order the author set. Throws what the API client throws.
 */
export async function fetchQuizRows(
  api: QuizApi,
  kind: QuizCacheKind,
  id: string,
): Promise<
  Array<LessonQuizResource | LevelQuizResource | LessonPracticeResource>
> {
  if (kind === 'practice') {
    const response = await api.fetchPractice!(id);
    return _.sortBy(
      _.get(response, 'data.data', []),
      'lessonpracticequestionorder',
    ) as LessonPracticeResource[];
  }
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
 *
 * Known limit: the copy is as old as its last fetch. The server scores a
 * result against the quiz's CURRENT questions and drops items it no longer
 * holds, so a copy older than an author's edit scores lower than it should
 * until the learner is next online (each online focus and each online open
 * refreshes it).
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
    if (rows.length > 0) {
      store.cache(kind, id, rows);
      void prefetchQuestionPictures(rows);
    } else store.drop(kind, id);
  } catch (error) {
    if (isGone(error)) store.drop(kind, id);
  }
}
