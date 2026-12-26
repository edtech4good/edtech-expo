// What the Scores pages say and in which order, without React.
import {
  baseLanguageOf,
  resolveText,
  type ContentText,
} from '@/i18n/contentText';
import { isAnswerBearingField } from '@/constants/ContentTranslations';
import type {
  TeacherPerson,
  TeacherQuestion,
  TeacherQuestionStanding,
  TeacherQuizStanding,
  TeacherResult,
  TeacherStanding,
} from '@/models';
import { BLANK_MARKER } from '@/screens/Practice/Corporate/FillBlank/fillBlankLogic';

import { averagePercent, resultState, type ResultState } from '../logic/results';
import type { Translate } from '../logic/words';

/** "average 61%"; nothing when nobody has tried. */
export function averageText(
  standing: Pick<TeacherStanding, 'average'>,
  t: Translate,
): string | null {
  const average = averagePercent(standing.average);
  return average === null ? null : t('teacher.scores.average', { average });
}

/** "9 of 24 passed · average 61%". */
export function standingText(
  standing: Pick<TeacherStanding, 'passed' | 'average'>,
  total: number,
  t: Translate,
): string {
  return [
    t('teacher.scores.passedOf', { passed: standing.passed, total }),
    averageText(standing, t),
  ]
    .filter(Boolean)
    .join(' · ');
}

export const passedShare = (passed: number, total: number): number =>
  total > 0 ? Math.min(1, passed / total) : 0;

export interface LearnerResult<L extends TeacherPerson = TeacherPerson> {
  learner: L;
  result?: TeacherResult;
  state: ResultState;
}

/**
 * The learners with their results: best first, those who have not tried last,
 * equal ones in the order the learners come in.
 */
export function learnerResults<L extends TeacherPerson>(
  learners: readonly L[],
  results: readonly TeacherResult[],
): LearnerResult<L>[] {
  const byId = new Map(results.map(r => [r.studentid, r]));
  const best = (row: LearnerResult<L>) => row.result?.best ?? -1;
  return learners
    .map(learner => {
      const result = byId.get(learner.studentid);
      return { learner, result, state: resultState(result) };
    })
    .sort((a, b) => best(b) - best(a));
}

export type ResultFilter = 'all' | ResultState;
export const RESULT_FILTERS: readonly ResultFilter[] = [
  'all',
  'passed',
  'notYet',
  'notTried',
];

export const filterResults = <T extends { state: ResultState }>(
  rows: readonly T[],
  filter: ResultFilter,
): T[] => rows.filter(row => filter === 'all' || row.state === filter);

/** The questions somebody got wrong, in the server's order (hardest first). */
export const missedQuestions = (
  questions: readonly TeacherQuestionStanding[],
): TeacherQuestionStanding[] => questions.filter(q => q.right < q.tried);

/**
 * What "Hardest questions" has to say: the missed questions, or none of them
 * when everybody who tried got every question right. null when there is
 * nothing true to say, for example after the quiz's questions were replaced.
 */
export function hardestQuestions(
  quiz: Pick<TeacherQuizStanding, 'tried' | 'questions' | 'results'>,
): TeacherQuestionStanding[] | null {
  if (quiz.tried === 0) return null;
  const missed = missedQuestions(quiz.questions);
  if (missed.length > 0) return missed;
  const allRight =
    quiz.questions.length > 0 &&
    // None was missed, so each answer counted was right; were all counted?
    quiz.questions.every(q => q.tried === quiz.tried) &&
    quiz.results.every(result => result.best >= 100);
  return allRight ? missed : null;
}

export type QuestionWords = ContentText & {
  /** As a screen reader says it: a blank is a pause, not underscores. */
  spoken: string;
};

/**
 * What a learner sees as the question, in the interface's language where
 * translated: of a sentence with blanks, the sentence (never translated: it is
 * what is graded); of any other question, its heading. When that is empty, the
 * other one; null when both are.
 */
export function questionWords(
  question: TeacherQuestion,
  language: string,
): QuestionWords | null {
  const { templatetypeid, translations, contentlanguage } = question;
  const heading = (): QuestionWords | null => {
    const found = resolveText(
      question.questionheading?.headingtext,
      translations,
      'headingtext',
      language,
      contentlanguage,
    );
    const text = found.text.trim();
    return text ? { text, language: found.language, spoken: text } : null;
  };
  const stem = (): QuestionWords | null => {
    const graded = isAnswerBearingField(templatetypeid, 'questiontext');
    const found = graded
      ? {
          text: question.questiontext ?? '',
          language: baseLanguageOf({ contentlanguage }),
        }
      : resolveText(
          question.questiontext,
          translations,
          'questiontext',
          language,
          contentlanguage,
        );
    const pieces = found.text.trim().split(BLANK_MARKER);
    const text = pieces.join('_____');
    if (!text) return null;
    return {
      text,
      language: found.language,
      spoken: pieces
        .map(piece => piece.trim())
        .filter(Boolean)
        .join(', '),
    };
  };
  return isAnswerBearingField(templatetypeid, 'questiontext')
    ? (stem() ?? heading())
    : (heading() ?? stem());
}
