// Results and shares, as the pages say them.
import { displayPercent } from '@/screens/MyProgress/awards/awardsLogic';
import type { Translate } from './words';

export type ResultState = 'passed' | 'notYet' | 'notTried';

/** No result: the learner has not tried. */
export const resultState = (result: { passed: boolean } | null | undefined): ResultState =>
  !result ? 'notTried' : result.passed ? 'passed' : 'notYet';

const PASS_PERCENT = 80;

/**
 * A result's percent, rounded; one that is not passed never reads as a pass
 * mark (79.6 reads 79).
 */
export function resultPercent(best: number, passed: boolean): number {
  const rounded = Math.round(best);
  return passed ? rounded : Math.min(rounded, PASS_PERCENT - 1);
}

/** An average, rounded; null when nobody has tried. */
export const averagePercent = (average: number | null): number | null =>
  average === null ? null : Math.round(average);

/**
 * The share of lessons done: the percent to show (never 100 when something is
 * missing, never 0 when something is done) and the bar's fraction. With
 * nothing to do the percent is null, shown as "–", and the bar empty.
 */
export function lessonShare(
  done: number,
  total: number,
): { percent: number | null; progress: number } {
  if (!(total > 0)) return { percent: null, progress: 0 };
  const progress = Math.min(1, Math.max(0, done / total));
  return { percent: displayPercent(progress * 100), progress };
}

export const percentText = (percent: number | null): string =>
  percent === null ? '–' : `${percent}%`;

/** "6 of 12 lessons". */
export const lessonsText = (done: number, total: number, t: Translate): string =>
  t('screen.myProgress.lessonsOfTotal', { done, total });

/** How far a learner's row says they are. */
export const rowLessonsText = (done: number, total: number, t: Translate): string =>
  total > 0 ? lessonsText(done, total, t) : t('teacher.noLessons');

/**
 * Every such text of a list, a line each. A row lays them out unseen under its
 * own, so that the column is as wide as the widest in every row.
 */
export const lessonsColumnText = (
  learners: readonly { lessonsCompleted: number; lessonsTotal: number }[],
  t: Translate,
): string =>
  Array.from(
    new Set(learners.map(l => rowLessonsText(l.lessonsCompleted, l.lessonsTotal, t))),
  ).join('\n');
