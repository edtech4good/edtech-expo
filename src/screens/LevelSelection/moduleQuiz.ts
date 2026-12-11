// What the module (level) quiz row on the corporate module screen shows, as
// pure rules with no react-native imports so `yarn test:modulequiz` can run
// them in plain node. LevelSelectionScreen only renders what this returns.
//
// The row is the module screen's one non-lesson row: a "Module quiz" chip, the
// question count, and one status line in place of the step dots. It is never
// locked (the app has no gating on purpose); it only becomes the next step
// once every lesson is done.
import type { ActivityStatus } from '../../models/Lesson';
import { PASS_PERCENTAGE } from '../../constants/progress';

/** What the screen knows about the module's quiz; null when the module has none. */
export interface ModuleQuizState {
  questionCount: number;
  /** The merged server and on-device status (activityProgress), todo when unknown. */
  status: ActivityStatus;
  /** The best score so far, 0 to 100, when known. */
  bestPercentage?: number;
  /** Done on this device, with the result still in the offline queue. */
  unsynced: boolean;
}

/** A translation key and its parameters, resolved by the screen's `t`. */
export interface TextRef {
  key: string;
  params?: Record<string, number>;
}

export interface ModuleQuizRowModel {
  status: ActivityStatus;
  /** Every lesson is done and the quiz is not passed: it gets the up-next treatment. */
  isNext: boolean;
  unsynced: boolean;
  questionCount: number;
  /** The row's title line, "{{count}} questions". */
  countText: TextRef;
  /** The one status line shown in place of the step dots. */
  statusLine: TextRef;
  /** The up-next pill's label key, only while the row is next. */
  ctaKey?: string;
  /**
   * Whether the pill's text is spoken in the row's label. Only when it adds
   * something: a started quiz says Continue; a todo quiz's status line already
   * starts with Start.
   */
  speakCta: boolean;
}

export const MODULE_QUIZ_KEYS = {
  chip: 'screen.level.moduleQuiz.chip',
  questions: 'screen.level.moduleQuiz.questions',
  todo: 'screen.level.moduleQuiz.status.todo',
  next: 'screen.level.moduleQuiz.status.next',
  inProgress: 'screen.level.moduleQuiz.status.inProgress',
  inProgressNoPercent: 'screen.level.moduleQuiz.status.inProgressNoPercent',
  done: 'screen.level.moduleQuiz.status.done',
  doneNoPercent: 'screen.level.moduleQuiz.status.doneNoPercent',
  /** The lesson step's own "saved on device, not synced" line, reused. */
  unsynced: 'screen.lesson.status.unsynced',
  start: 'cta.start',
  continue: 'cta.continue',
  footer: 'cta.startModuleQuiz',
} as const;

const percentOf = (best: number | undefined): number | undefined =>
  best === undefined || Number.isNaN(best) ? undefined : Math.round(best);

/**
 * The row for a module, or null when it has no quiz (no row at all).
 * `allLessonsDone` is the screen's own lesson verdict (lessonStatusFor).
 */
export function moduleQuizRowModel(
  quiz: ModuleQuizState | null,
  allLessonsDone: boolean,
  // False until this level's lessons have loaded: the lesson list is empty
  // then, which must not read as "every lesson is done".
  lessonsKnown: boolean = true,
): ModuleQuizRowModel | null {
  if (!quiz) return null;
  const { status, unsynced } = quiz;
  const percent = percentOf(quiz.bestPercentage);
  const isNext = lessonsKnown && allLessonsDone && status !== 'done';

  let statusLine: TextRef;
  if (status === 'done') {
    statusLine = unsynced
      ? { key: MODULE_QUIZ_KEYS.unsynced }
      : percent === undefined
        ? { key: MODULE_QUIZ_KEYS.doneNoPercent }
        : { key: MODULE_QUIZ_KEYS.done, params: { percent } };
  } else if (status === 'inProgress') {
    statusLine =
      percent === undefined
        ? { key: MODULE_QUIZ_KEYS.inProgressNoPercent }
        : { key: MODULE_QUIZ_KEYS.inProgress, params: { percent } };
  } else {
    statusLine = isNext
      ? { key: MODULE_QUIZ_KEYS.next }
      : { key: MODULE_QUIZ_KEYS.todo, params: { pass: PASS_PERCENTAGE } };
  }

  return {
    status,
    isNext,
    unsynced: status === 'done' && unsynced,
    questionCount: quiz.questionCount,
    countText: {
      key: MODULE_QUIZ_KEYS.questions,
      params: { count: quiz.questionCount },
    },
    statusLine,
    speakCta: isNext && status === 'inProgress',
    ctaKey: isNext
      ? status === 'inProgress'
        ? MODULE_QUIZ_KEYS.continue
        : MODULE_QUIZ_KEYS.start
      : undefined,
  };
}

/**
 * The status and best score the row shows. Once the server's own answer is
 * held for this learner and no result of theirs is waiting in the queue, the
 * server's values are the truth (it may mark lower than the app did). While a
 * result is queued, or before any server answer, the on-device values (which
 * only rise) stand in.
 */
export function moduleQuizDisplay(
  entry:
    | {
        status: ActivityStatus;
        bestPercentage?: number;
        serverStatus?: ActivityStatus;
        serverBestPercentage?: number;
      }
    | undefined,
  queued: boolean,
): { status: ActivityStatus; bestPercentage?: number } {
  if (!entry) return { status: 'todo' };
  if (entry.serverStatus !== undefined && !queued)
    return {
      status: entry.serverStatus,
      bestPercentage: entry.serverBestPercentage,
    };
  return { status: entry.status, bestPercentage: entry.bestPercentage };
}

/** Whether any result for this level's module quiz is queued for this learner. */
export function hasQueuedModuleQuiz(
  pending: ReadonlyArray<{ kind: string; lessonId: string; ownerId: string | null }>,
  levelId: string,
  userId: string | null,
): boolean {
  return pending.some(
    item =>
      item.kind === 'levelquiz' &&
      item.lessonId === levelId &&
      item.ownerId === userId,
  );
}

/**
 * Whether a done module quiz is still waiting in the offline queue: the same
 * rule as a lesson step's (done, and a queued result for it that belongs to
 * this learner). The queue keys a module quiz result by the levelid.
 */
export function isModuleQuizUnsynced(
  pending: ReadonlyArray<{ kind: string; lessonId: string; ownerId: string | null }>,
  levelId: string,
  userId: string | null,
  status: ActivityStatus,
): boolean {
  if (status !== 'done' || !levelId) return false;
  return pending.some(
    item =>
      item.kind === 'levelquiz' &&
      item.lessonId === levelId &&
      item.ownerId === userId,
  );
}

/**
 * Whether a lesson's quiz is done on this device with its result still in the
 * offline queue: the same rule as the module quiz's and a lesson step's. The
 * queue keys a lesson quiz result (kind 'quiz') by the lessonquizid, so a
 * lesson is matched to its queued result through the quiz ids of its cached
 * structure, never through the lesson's own id. `statusOf` is the merged
 * server and on-device status of a quiz (activityProgress); a failed attempt
 * is not done, so it never shows the badge.
 */
export function isLessonQuizUnsynced(
  pending: ReadonlyArray<{ kind: string; lessonId: string; ownerId: string | null }>,
  quizIds: readonly string[],
  userId: string | null,
  statusOf: (quizId: string) => ActivityStatus | undefined,
): boolean {
  return quizIds.some(
    quizId =>
      statusOf(quizId) === 'done' &&
      pending.some(
        item =>
          item.kind === 'quiz' &&
          item.lessonId === quizId &&
          item.ownerId === userId,
      ),
  );
}

/** What a finished attempt writes on the device before the server confirms it. */
export function localAttemptStatus(percentage: number): {
  status: ActivityStatus;
  bestPercentage: number;
} {
  return {
    status: percentage >= PASS_PERCENTAGE ? 'done' : 'inProgress',
    bestPercentage: Math.round(percentage),
  };
}
