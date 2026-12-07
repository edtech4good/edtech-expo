import { useMemo, useState } from 'react';
import { useApi } from '../api/ApiContext';
import {
  LessonQuizResource,
  LevelQuizResource,
  LevelQuizResult,
  QuizResult,
} from '@/models';
import _ from 'lodash';
import { submitResult } from '../pendingResults';
import { refreshAwardsAfterResult } from '../awards';
import { saveResultThenAwards } from '../awardsFlow';
import useDesign from './useDesign';
import { useAppSelector } from '@/redux';
import { getSelectedLanguage } from '@/redux/slices';
import { overlayQuestionRows } from '@/transforms/Content';
import { levelQuizRowsFromResponse } from '@/transforms/LevelQuiz';

export type QuizKind = 'lesson' | 'level';

/**
 * The quiz behind the quiz screen: a lesson quiz (`quizId` is the
 * lessonquizid) or, with kind 'level', a module quiz (`quizId` is the
 * levelid). The two differ only in the fetch (and its order field) and the
 * queue kind the result is saved under.
 */
export default function useQuiz(quizId: string, kind: QuizKind = 'lesson') {
  const api = useApi();
  const { isCorporate } = useDesign();
  const [isFetching, setIsFetching] = useState(false);
  const language = useAppSelector(getSelectedLanguage);
  // Raw rows (translations included); the screens read the overlay of the
  // interface language over them, so a language switch needs no refetch.
  const [rawQuestions, setQuestions] = useState<
    Array<LessonQuizResource | LevelQuizResource>
  >([]);
  const questions = useMemo(
    () => overlayQuestionRows(rawQuestions, language),
    [rawQuestions, language],
  );

  const fetch = async () => {
    await setIsFetching(true);
    if (kind === 'level') {
      const response = await api.fetchLevelQuiz(quizId);
      await setQuestions(levelQuizRowsFromResponse(response.data));
    } else {
      const response = await api.fetchQuiz(quizId);
      await setQuestions(
        _.sortBy(_.get(response, 'data.data', []), 'lessonquizquestionorder'),
      );
    }
    await setIsFetching(false);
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

  return { fetch, saveResult, isFetching, questions };
}
