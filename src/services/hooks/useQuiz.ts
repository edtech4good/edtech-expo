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
import { useRecognition } from '../recognition';
import useCachedQuestions from './useCachedQuestions';
export type { QuizLoadStatus } from './useCachedQuestions';

export type QuizKind = 'lesson' | 'level';

/**
 * The quiz behind the quiz screen: a lesson quiz (`quizId` is the
 * lessonquizid) or, with kind 'level', a module quiz (`quizId` is the
 * levelid). The two differ only in the fetch (and its order field) and the
 * queue kind the result is saved under.
 */
export default function useQuiz(quizId: string, kind: QuizKind = 'lesson') {
  const api = useApi();
  const recognition = useRecognition();
  // Fetch, the copy kept on the device, the offline states and the language
  // overlay are shared with the practice screen (useCachedQuestions).
  const { fetch, isFetching, questions, status } = useCachedQuestions<
    LessonQuizResource | LevelQuizResource
  >(quizId, kind);

  // The save is exactly the pre-awards one (enqueue, then flush). Only with
  // awards on (services/recognition), and only once the server has accepted it, awards are looked for in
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
      enabled: recognition,
      startMs: results.starttime,
      afterSynced: startMs => refreshAwardsAfterResult(api, startMs),
    });

  return { fetch, saveResult, isFetching, questions, status };
}
