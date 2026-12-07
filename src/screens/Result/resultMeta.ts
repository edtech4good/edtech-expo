/**
 * The small line under the corporate result's headline: where the result
 * belongs. A lesson quiz or practice names its curriculum grade, level and
 * lesson; a module quiz belongs to no lesson, so it stops at the level (the
 * selected lesson, still held from earlier, must not be named).
 */
export function resultMetaLine(
  parts: {
    gradeName?: string | null;
    levelName?: string | null;
    lessonName?: string | null;
  },
  isLevelQuiz: boolean,
): string {
  return [
    parts.gradeName,
    parts.levelName,
    isLevelQuiz ? undefined : parts.lessonName,
  ]
    .filter((value): value is string => Boolean(value))
    .join(' · ');
}
