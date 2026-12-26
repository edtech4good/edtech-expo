/**
 * Invented answers to the six teacher requests, for tests. Every name is made
 * up. `answers.*` return a fresh copy each time.
 */
import type {
  TeacherClassesAnswer,
  TeacherLearnerAnswer,
  TeacherModuleAnswer,
  TeacherOverviewAnswer,
  TeacherOverviewModule,
  TeacherQuizAnswer,
} from '../../../../models/Teacher';

export const ASOF = '2026-12-26T03:42:00.000Z';

export const module_ = (
  levelid: string,
  current: number,
  levelname = `Module ${levelid}`,
  gradeid = 'g1',
  curriculumid = 'c1',
): TeacherOverviewModule => ({
  levelid,
  levelname,
  levelorder: 1,
  grade: { gradeid, gradename: `Grade ${gradeid}` },
  curriculum: { curriculumid, curriculumname: `Curriculum ${curriculumid}` },
  learners: 3,
  current,
});

const level = { levelid: 'lv1', levelname: 'Adding', levelorder: 1 };
const lesson = { lessonid: 'ls7', lessonname: 'Adding to ten', lessonorder: 7 };
const person = { studentid: 'st1', firstname: 'Testa', username: 'testa.k' };
const standing = { tried: 1, passed: 0, average: 60, hard: false };
const result = { studentid: 'st1', tries: 2, best: 60, passed: false, lasttry: ASOF };

export const answers = {
  classes: (
    classes: Array<[string, string, number]> = [
      ['s1', 'Class 1A', 3],
      ['s2', 'ថ្នាក់ទី ២ក', 0],
    ],
  ): TeacherClassesAnswer => ({
    asof: ASOF,
    classes: classes.map(([standardid, standardname, learners]) => ({
      standardid,
      standardname,
      learners,
    })),
  }),

  overview: (
    standardid = 's1',
    modules: TeacherOverviewModule[] = [module_('lv1', 1), module_('lv2', 2)],
  ): TeacherOverviewAnswer => ({
    asof: ASOF,
    recent: {
      days: 7,
      since: '2026-12-19T03:42:00.000Z',
      lessonsCompleted: 31,
      quizzesPassed: 12,
      awards: 2,
      certificates: 0,
    },
    class: { standardid, standardname: `Class ${standardid}` },
    totals: { learners: 1, active: 1, lessonsCompleted: 6, lessonsTotal: 12 },
    learners: [
      {
        ...person,
        lastactive: ASOF,
        lessonsCompleted: 6,
        lessonsTotal: 12,
        reasons: [],
      },
    ],
    modules,
    newawards: [],
    newcertificates: [],
  }),

  learner: (studentid = 'st1'): TeacherLearnerAnswer => ({
    asof: ASOF,
    learner: {
      ...person,
      studentid,
      class: { standardid: 's1', standardname: 'Class 1A' },
      lastactive: ASOF,
    },
    totals: { lessonsCompleted: 6, lessonsTotal: 12 },
    reasons: [],
    modules: [],
    quizzes: [],
    awards: [],
    certificates: [],
  }),

  module: (): TeacherModuleAnswer => ({
    asof: ASOF,
    class: { standardid: 's1', standardname: 'Class 1A' },
    level: {
      ...level,
      grade: { gradeid: 'g1', gradename: 'Grade 1' },
      curriculum: { curriculumid: 'c1', curriculumname: 'Numbers' },
    },
    learners: [person],
    lessons: [
      {
        ...lesson,
        quizzes: [
          { lessonquizid: 'q1', lessonquizname: 'Quiz', ...standing, results: [result] },
        ],
      },
    ],
    levelquiz: null,
  }),

  quiz: (withLesson = true): TeacherQuizAnswer => ({
    asof: ASOF,
    class: { standardid: 's1', standardname: 'Class 1A' },
    level,
    lesson: withLesson ? lesson : null,
    learners: [person],
    quizzes: [
      {
        lessonquizid: withLesson ? 'q1' : null,
        lessonquizname: withLesson ? 'Quiz' : null,
        ...standing,
        results: [result],
        questions: [],
      },
    ],
  }),
};
