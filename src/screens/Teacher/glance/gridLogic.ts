// The table of a whole module: its columns, what each learner has in them, and
// the sizes both halves of it share. No React.
import type {
  TeacherModuleAnswer,
  TeacherModuleLesson,
  TeacherResult,
} from '@/models';

import { resultPercent } from '../logic/results';

/** As many learners as are shown before "Show all". */
export const SHOWN = 10;
const NAME_WIDTH = 150;
const COLUMN_MIN = 96;
export const NEW_EARNED = 5;
/** 48 for the finger on a name or a head, and the line above the row. */
const ROW_MIN = 49;
/** What stands left and right of the words in a column: a head, a mark, the last row. */
export const SIDE = { head: 4, mark: 6, foot: 4 };

export interface GridColumn {
  key: string;
  /** null: the module's own quiz. */
  lesson: TeacherModuleLesson | null;
  /** One map of results by learner for each quiz of the column. */
  quizzes: ReadonlyMap<string, TeacherResult>[];
}

export type GridCell =
  | { kind: 'passed' }
  /** The best try on the only quiz, not passed yet. */
  | { kind: 'tried'; percent: number }
  /** A lesson with several quizzes, not all of them passed. */
  | { kind: 'part'; passed: number; total: number }
  | { kind: 'notTried' };

const byLearner = (results: readonly TeacherResult[]) =>
  new Map(results.map(result => [result.studentid, result]));

/**
 * Every quiz page of the module in teaching order: the lessons that have a
 * quiz, then the module's quiz when there is one.
 */
export function gridColumns(module: TeacherModuleAnswer): GridColumn[] {
  const columns: GridColumn[] = [...module.lessons]
    .sort((a, b) => a.lessonorder - b.lessonorder)
    .filter(lesson => lesson.quizzes.length > 0)
    .map(lesson => ({
      key: lesson.lessonid,
      lesson,
      quizzes: lesson.quizzes.map(quiz => byLearner(quiz.results)),
    }));
  if (module.levelquiz) {
    columns.push({
      key: 'module-quiz',
      lesson: null,
      quizzes: [byLearner(module.levelquiz.results)],
    });
  }
  return columns;
}

export function gridCell(column: GridColumn, studentid: string): GridCell {
  const results = column.quizzes.map(quiz => quiz.get(studentid));
  const passed = results.filter(result => result?.passed).length;
  if (passed === results.length) return { kind: 'passed' };
  if (results.every(result => !result)) return { kind: 'notTried' };
  if (results.length > 1) return { kind: 'part', passed, total: results.length };
  return { kind: 'tried', percent: resultPercent(results[0]!.best, false) };
}

/** How many of these learners passed all the quizzes of a column. */
export const passedCount = (
  column: GridColumn,
  learners: readonly { studentid: string }[],
): number =>
  learners.filter(l => gridCell(column, l.studentid).kind === 'passed').length;

const larger = (fontScale: number) => Math.max(1, fontScale);

/** The names' column grows with the device's text size, up to 1.5 times. */
export const nameWidth = (fontScale: number): number =>
  NAME_WIDTH * Math.min(larger(fontScale), 1.5);

/**
 * The columns beside the names share the width of the table; none is narrower
 * than the least, which grows with the text size so that its words still fit.
 */
export function columnWidth(tableWidth: number, columns: number, fontScale: number): number {
  const least = COLUMN_MIN * larger(fontScale);
  if (columns < 1) return least;
  return Math.max(least, (tableWidth - nameWidth(fontScale)) / columns);
}

/**
 * The heights of the table's rows, from the line height of its text and the
 * text size the device asks for. The head holds "Lesson 3" over a name of at
 * most two lines; a row and the last row hold at most two lines.
 */
export function gridHeights(line: number, fontScale: number) {
  const lines = (n: number) => Math.ceil(n * line * fontScale);
  return {
    head: Math.max(ROW_MIN, lines(3) + 14),
    row: Math.max(ROW_MIN, lines(2) + 10),
    foot: Math.max(44, lines(2) + 10),
  };
}

/** The newest first, at most five. */
export const newest = <T>(items: readonly T[], time: (item: T) => string): T[] =>
  [...items]
    .sort((a, b) => Date.parse(time(b)) - Date.parse(time(a)))
    .slice(0, NEW_EARNED);
