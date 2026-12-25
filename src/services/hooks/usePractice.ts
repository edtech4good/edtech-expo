import { useApi } from '../api/ApiContext';
import { LessonPracticeResource, PracticeResult } from '@/models';
import { submitResult } from '../pendingResults';
import { refreshAwardsAfterResult } from '../awards';
import { saveResultThenAwards } from '../awardsFlow';
import { useRecognition } from '../recognition';
import useCachedQuestions from './useCachedQuestions';

/**
 * The practice behind the practice screen. Its questions come from the server
 * and are kept on the device, so a practice already opened (or prefetched on
 * the lesson screen) opens offline; with nothing kept and no connection,
 * `status` says so instead of leaving an empty screen. Results queue offline
 * exactly as before.
 */
export default function usePractice(lessonLearningId: string) {
  const api = useApi();
  const recognition = useRecognition();
  const { fetch, isFetching, questions, status } =
    useCachedQuestions<LessonPracticeResource>(lessonLearningId, 'practice');

  // The save is exactly the pre-awards one (enqueue, then flush). Only with
  // awards on (services/recognition), and only once the server has accepted it, awards are looked for in
  // the background; that check is never awaited here (awardsFlow).
  const saveResult = (results: PracticeResult) =>
    saveResultThenAwards({
      submit: () =>
        submitResult(api, {
          kind: 'practice',
          lessonId: lessonLearningId,
          payload: results,
        }),
      enabled: recognition,
      startMs: results.starttime,
      afterSynced: startMs => refreshAwardsAfterResult(api, startMs),
    });

  return { fetch, saveResult, questions, isFetching, status };
}
