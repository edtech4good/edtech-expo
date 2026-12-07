import _ from 'lodash';
import type {
  LevelQuizQuestionResult,
  LevelQuizResource,
} from '@/models';
import type { AnswerV1 } from '../utils/answerV1';

/**
 * The module quiz's question rows out of GET question/level/:levelid, in the
 * order the author set (`levelquizquestionorder`, not the lesson quiz's
 * `lessonquizquestionorder`). An empty or failed answer gives no rows.
 */
export const levelQuizRowsFromResponse = (data: unknown): LevelQuizResource[] =>
  _.sortBy(
    _.get(data, 'data.levelquizquestions', []) as LevelQuizResource[],
    'levelquizquestionorder',
  );

/** One answered module quiz question, in the shape the server's result route takes. */
export const toLevelQuizQuestionResult = (
  isCorrect: boolean,
  question: LevelQuizResource,
  answer?: AnswerV1 | null,
): LevelQuizQuestionResult => ({
  iscorrect: isCorrect,
  levelid: question.levelid,
  levelquizquestionid: question.levelquizquestionid,
  questionid: question.questionid,
  // Omitted (not undefined-valued) when the renderer gave no answer.
  ...(answer !== undefined ? { answer } : {}),
});
