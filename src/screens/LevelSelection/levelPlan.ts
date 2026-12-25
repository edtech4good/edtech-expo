// What the module screen shows about its lessons and its quiz, as pure rules
// with no react-native imports so they run under plain node. Both designs of
// LevelSelectionScreen only render what this returns.
import type { Lesson } from '../../models/Lesson';
import type { LessonStepDotsProps } from '../../components/ui/LessonStepDots';
import { LevelNextStep, pickLevelNextStep } from '../LessonSelection/nextStep';
import {
  MODULE_QUIZ_KEYS,
  ModuleQuizRowModel,
  ModuleQuizState,
  moduleQuizRowModel,
  TextRef,
} from './moduleQuiz';

export type LessonSteps = LessonStepDotsProps['steps'];
export type LessonStatus = 'done' | 'inProgress' | 'todo';

// The server flags a lesson `completed` once it clears the lesson's pass
// mark (e.g. 80/100 points) — that can happen before `progress` reaches 100.
// Older/cached responses may lack the flag, so fall back to the previous
// `progress >= 100` behavior when it is absent. This is now only the
// fallback rule (see `lessonStatusFor` below) — used when the real step
// structure for a lesson hasn't been cached yet, or when a lesson has no
// items in any of the three types.
const isLessonDone = (lesson: Lesson): boolean =>
  lesson.completed === true || (lesson.progress ?? 0) >= 100;

// A dot's state and how many items of its type the lesson has (a bare state
// counts as one item).
const stateAndTotal = (input: LessonSteps[keyof LessonSteps]) =>
  typeof input === 'string'
    ? { state: input, total: 1 }
    : { state: input.state, total: input.total ?? 1 };

// Jesse, 26 Sep: a lesson row's status must follow its step dots, not the
// server's lesson-level rule — a row could say "Done" with a hollow dot, or
// show three green dots and not be "done", because `isLessonDone` (points
// >= 80%) and the per-step dots were computed independently. This is the
// single source of truth for a lesson's derived status; every consumer on
// this screen (row status, the up-next pick, the header count/%, and the
// footer CTA) must go through it so they can't disagree with each other.
//
// - When the real step structure is known (`stepsFor` returns something):
//   only types with at least one item count. `done` when every such type is
//   `done`; `inProgress` when any item has been started (state `current` or
//   `done`) but not all types are done; `todo` otherwise. A lesson with zero
//   items in all three types falls back to the server rule below — there's
//   nothing to derive a status from.
// - When the structure isn't cached yet (offline first load, before any
//   `lesson/level/:levelid/steps` fetch has succeeded): fall back to the
//   server rule (`isLessonDone` / `progress > 0`).
//
// Because the dots read the same `activityProgress` store that offline
// practice/quiz/video writes land in, a lesson finished offline shows
// "Done" here immediately, without waiting for a server round-trip.
function lessonStatusFor(
  lesson: Lesson,
  steps: LessonSteps | undefined,
): LessonStatus {
  if (steps) {
    const withItems = (Object.keys(steps) as Array<keyof LessonSteps>)
      .map(key => stateAndTotal(steps[key]))
      .filter(info => info.total > 0);
    if (withItems.length > 0) {
      if (withItems.every(info => info.state === 'done')) return 'done';
      if (withItems.some(info => info.state === 'current' || info.state === 'done'))
        return 'inProgress';
      return 'todo';
    }
  }
  if (isLessonDone(lesson)) return 'done';
  if ((lesson.progress ?? 0) > 0) return 'inProgress';
  return 'todo';
}

// The /level/<id> response carries one aggregate progress per lesson —
// nothing per-step (see the Lesson model: lessonlearnings/practices/quizzes
// carry only names and orders). Until the API exposes per-step completion,
// the dots are a coarse, monotonic approximation: a finished lesson is all
// done; a started lesson is presumed to have finished Learning and be in
// Practice; the up-next untouched lesson starts at Learning.
function approximateSteps(
  progress: number,
  isNext: boolean,
  done: boolean,
): LessonSteps {
  if (done) return { learning: 'done', practice: 'done', quiz: 'done' };
  if (progress > 0)
    return { learning: 'done', practice: 'current', quiz: 'todo' };
  if (isNext) return { learning: 'current', practice: 'todo', quiz: 'todo' };
  return { learning: 'todo', practice: 'todo', quiz: 'todo' };
}

export interface PlannedLesson {
  lesson: Lesson;
  status: LessonStatus;
  /** The cached step structure, or the coarse estimate while there is none. */
  steps: LessonSteps;
  isNext: boolean;
}

export interface LevelPlan {
  lessons: PlannedLesson[];
  doneCount: number;
  /** Whole number, 0 to 100. */
  percent: number;
  nextStep: LevelNextStep | undefined;
  /** The lesson the next step is, when it is a lesson. */
  upNext: Lesson | undefined;
  /** The up-next lesson's "Start" / "Continue". */
  upNextCtaKey: 'cta.start' | 'cta.continue';
  quizRow: ModuleQuizRowModel | null;
  /** The footer button's label; null when nothing is next (no footer). */
  footer: TextRef | null;
}

export function levelPlan({
  lessons,
  stepsFor,
  moduleQuiz,
  lessonsKnown,
}: {
  /** In lesson order. */
  lessons: readonly Lesson[];
  stepsFor: (lessonid: string) => LessonSteps | undefined;
  moduleQuiz: ModuleQuizState | null;
  /** False until this level's lessons have loaded. */
  lessonsKnown: boolean;
}): LevelPlan {
  // Derive every lesson's status once, from its real step structure when
  // it's cached (falling back to the server rule otherwise) — see
  // `lessonStatusFor` above. Row status, the up-next pick, the header
  // count/%, and the footer CTA all read off this same array so they
  // can't disagree with each other.
  const statusedLessons = lessons.map(lesson => {
    const steps = stepsFor(lesson.lessonid);
    return { lesson, steps, status: lessonStatusFor(lesson, steps) };
  });
  const doneCount = statusedLessons.filter(
    ({ status }) => status === 'done',
  ).length;
  // The next step is the first lesson not done and, once every lesson is
  // done, the module quiz (when it has one and it is not passed). The
  // module quiz row and the footer both read this, so they agree.
  // The lesson list is empty until this level's answer has landed (and
  // stays so offline), which must not read as "every lesson is done": the
  // quiz is only ever next once this level's lessons are known.
  const nextStep = pickLevelNextStep(
    statusedLessons.map(({ lesson, status }) => ({
      id: lesson.lessonid,
      status,
    })),
    moduleQuiz ? moduleQuiz.status : null,
    lessonsKnown,
  );
  const upNextEntry =
    nextStep?.kind === 'lesson'
      ? statusedLessons.find(({ lesson }) => lesson.lessonid === nextStep.id)
      : undefined;
  const upNext = upNextEntry?.lesson;
  const quizRow = moduleQuizRowModel(
    moduleQuiz,
    statusedLessons.every(({ status }) => status === 'done'),
    lessonsKnown,
  );
  // The server's level `progress` is points-based and can disagree with
  // the "N of M lessons" count above it (e.g. "1 of 4 lessons · 100%"
  // when only one of four lessons is actually done) — per the design
  // (spec shows "10 of 16 lessons · 62%"), derive the header % (and its
  // bar) from the same doneCount/total lesson-count rule as the list
  // instead, so the two numbers can never disagree.
  const percent =
    lessons.length > 0
      ? Math.min(100, Math.round((doneCount / lessons.length) * 100))
      : 0;

  // Footer CTA per Jesse's rule: "Start" only when the up-next lesson's
  // derived status is `todo`; any started work (`inProgress`) reads
  // "Continue". `upNextEntry` is undefined once every lesson is done, so
  // this only matters while the footer is actually shown.
  const upNextIsStarted = upNextEntry?.status === 'inProgress';
  const upNextCtaKey = upNextIsStarted ? 'cta.continue' : 'cta.start';
  const upNextOrder = upNext?.lessonorder;
  // Fall back to the plain "Continue"/"Start" CTA when the lesson number
  // is missing — "Continue Lesson " with a blank number reads as broken.
  const footer: TextRef | null = !nextStep
    ? null
    : nextStep.kind === 'moduleQuiz'
    ? { key: MODULE_QUIZ_KEYS.footer }
    : upNextOrder != null
    ? {
        key: upNextIsStarted ? 'cta.continueLesson' : 'cta.startLesson',
        params: { n: upNextOrder },
      }
    : { key: upNextCtaKey };

  return {
    lessons: statusedLessons.map(({ lesson, steps, status }) => {
      const isNext = lesson.lessonid === upNext?.lessonid;
      return {
        lesson,
        status,
        isNext,
        steps:
          steps ??
          approximateSteps(lesson.progress ?? 0, isNext, status === 'done'),
      };
    }),
    doneCount,
    percent,
    nextStep,
    upNext,
    upNextCtaKey,
    quizRow,
    footer,
  };
}
