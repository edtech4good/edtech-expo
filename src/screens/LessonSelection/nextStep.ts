/**
 * The lesson's "next step": the first activity, in learnings -> practices ->
 * quizzes order, that is not done yet and that this build can open. An item
 * of a type the build cannot render is never done (it posts no progress), so
 * without the `openable` filter it would sit as the "next step" for ever and
 * the footer button would try to open it.
 */
export function pickNextStep<T extends { id: string }>(
  steps: readonly T[],
  statusFor: (id: string) => 'done' | 'inProgress' | 'todo',
  isOpenable: (step: T) => boolean,
): T | undefined {
  return steps.find(step => isOpenable(step) && statusFor(step.id) !== 'done');
}

export type LevelNextStep =
  | { kind: 'lesson'; id: string }
  | { kind: 'moduleQuiz' };

/**
 * The module's "next step": the first lesson that is not done, in order, and
 * only once every lesson is done, the module quiz (when the module has one
 * and it is not passed). Same rule as a lesson's, with the module quiz as the
 * step after the last lesson. `moduleQuizStatus` is null for a module with no
 * quiz. `lessonsKnown` is false while the level's lessons have not loaded (the
 * list is empty then, which is not "all done"): the quiz is never next.
 */
export function pickLevelNextStep(
  lessons: ReadonlyArray<{
    id: string;
    status: 'done' | 'inProgress' | 'todo';
  }>,
  moduleQuizStatus: 'done' | 'inProgress' | 'todo' | null,
  lessonsKnown: boolean = true,
): LevelNextStep | undefined {
  if (!lessonsKnown) moduleQuizStatus = null;
  const MODULE_QUIZ_ID = 'module-quiz';
  const steps: Array<{ id: string; step: LevelNextStep }> = [
    ...lessons.map(lesson => ({
      id: `lesson:${lesson.id}`,
      step: { kind: 'lesson', id: lesson.id } as LevelNextStep,
    })),
    ...(moduleQuizStatus !== null
      ? [{ id: MODULE_QUIZ_ID, step: { kind: 'moduleQuiz' } as LevelNextStep }]
      : []),
  ];
  const statusById = new Map<string, 'done' | 'inProgress' | 'todo'>([
    ...lessons.map(
      lesson => [`lesson:${lesson.id}`, lesson.status] as [string, 'done' | 'inProgress' | 'todo'],
    ),
    ...(moduleQuizStatus !== null
      ? [[MODULE_QUIZ_ID, moduleQuizStatus] as [string, 'done' | 'inProgress' | 'todo']]
      : []),
  ]);
  return pickNextStep(
    steps,
    id => statusById.get(id) ?? 'todo',
    () => true,
  )?.step;
}
