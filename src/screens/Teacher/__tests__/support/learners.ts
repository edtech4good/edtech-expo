/** Invented learners for the order and search tests. */
import type { TeacherOverviewLearner, TeacherReason } from '../../../../models/Teacher';

export const learner = (
  firstname: string,
  extra: Partial<TeacherOverviewLearner> = {},
): TeacherOverviewLearner => ({
  studentid: `id-${firstname}`,
  firstname,
  username: `${firstname.toLowerCase()}.u`,
  lastactive: '2026-12-26T03:00:00.000Z',
  lessonsCompleted: 1,
  lessonsTotal: 4,
  reasons: [],
  ...extra,
});

export const stuck = (tries: number): TeacherReason => ({
  reason: 'stuck',
  level: { levelid: 'v', levelname: 'Adding', levelorder: 1 },
  lesson: { lessonid: 'l', lessonname: 'Adding to ten', lessonorder: 7 },
  tries,
  best: 60,
});
export const inactive = (days: number): TeacherReason => ({ reason: 'inactive', days });
export const notStarted: TeacherReason = { reason: 'not_started' };
export const names = (list: Array<{ firstname: string }>) => list.map(l => l.firstname);
