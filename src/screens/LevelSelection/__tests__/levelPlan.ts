/**
 * What both module screens show (src/screens/LevelSelection/levelPlan.ts):
 * statuses, the count and percent, the next step, the quiz row and the
 * footer's words.
 *
 * Plain script run by `tsx` (package.json `test:kidslesson`).
 */
import assert from 'node:assert/strict';
import { levelPlan, LessonSteps } from '../levelPlan';
import { MODULE_QUIZ_KEYS, ModuleQuizState } from '../moduleQuiz';
import type { Lesson } from '../../../models/Lesson';

let passed = 0;
function check(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`ok  ${name}`);
  } catch (e) {
    console.error(`FAIL ${name}`);
    throw e;
  }
}

const lesson = (n: number, over: Partial<Lesson> = {}): Lesson =>
  ({
    lessonid: `ls${n}`,
    lessonname: n === 1 ? 'រាប់លេខ' : `Lesson ${n}`,
    lessonorder: n,
    progress: 0,
    completed: false,
    ...over,
  } as Lesson);
const done = (n: number) => lesson(n, { completed: true });
const quiz = (over: Partial<ModuleQuizState> = {}): ModuleQuizState => ({
  questionCount: 3,
  status: 'todo',
  unsynced: false,
  ...over,
});
const plan = (
  lessons: Lesson[],
  over: Partial<Parameters<typeof levelPlan>[0]> = {},
) =>
  levelPlan({
    lessons,
    stepsFor: () => undefined,
    moduleQuiz: quiz(),
    lessonsKnown: true,
    ...over,
  });

check('nothing started: the first lesson is next, 0 of 3, "Start Lesson 1", the quiz is not next', () => {
  const p = plan([lesson(1), lesson(2), lesson(3)]);
  assert.deepEqual(p.lessons.map(l => l.status), ['todo', 'todo', 'todo']);
  assert.deepEqual(p.lessons.map(l => l.isNext), [true, false, false]);
  assert.equal(p.doneCount, 0);
  assert.equal(p.percent, 0);
  assert.deepEqual(p.footer, { key: 'cta.startLesson', params: { n: 1 } });
  assert.equal(p.upNextCtaKey, 'cta.start');
  assert.equal(p.quizRow?.isNext, false);
  assert.deepEqual(p.lessons[0].steps, { learning: 'current', practice: 'todo', quiz: 'todo' });
  assert.deepEqual(p.lessons[1].steps, { learning: 'todo', practice: 'todo', quiz: 'todo' });
});

check('one done and one in progress: that one is next with "Continue", 1 of 3 is 33%', () => {
  const p = plan([done(1), lesson(2, { progress: 40 }), lesson(3)]);
  assert.deepEqual(p.lessons.map(l => l.status), ['done', 'inProgress', 'todo']);
  assert.deepEqual(p.lessons.map(l => l.isNext), [false, true, false]);
  assert.equal(p.percent, 33);
  assert.deepEqual(p.footer, { key: 'cta.continueLesson', params: { n: 2 } });
  assert.equal(p.upNext?.lessonid, 'ls2');
});

check('the percent is rounded to the nearest whole number: 2 of 3 is 67', () => {
  assert.equal(plan([done(1), done(2), lesson(3)]).percent, 67);
});

check('the cached steps decide the status over the server rule', () => {
  const steps: Record<string, LessonSteps> = {
    ls1: {
      learning: { state: 'done', done: 1, total: 1 },
      practice: { state: 'todo', done: 0, total: 0 },
      quiz: { state: 'todo', done: 0, total: 1 },
    },
  };
  const p = plan([done(1)], { stepsFor: id => steps[id] });
  assert.equal(p.lessons[0].status, 'inProgress');
  assert.equal(p.lessons[0].steps, steps.ls1);
});

check('a bare state, or one with no total, counts as one item, as the dots draw it', () => {
  const p = plan([lesson(1)], {
    stepsFor: () => ({ learning: { state: 'todo' }, practice: 'done', quiz: 'done' }),
  });
  assert.equal(p.lessons[0].status, 'inProgress');
});

check('all lessons done, the quiz not passed: the quiz is next and the footer starts it', () => {
  const p = plan([done(1), done(2)]);
  assert.deepEqual(p.nextStep, { kind: 'moduleQuiz' });
  assert.equal(p.upNext, undefined);
  assert.equal(p.percent, 100);
  assert.equal(p.quizRow?.isNext, true);
  assert.deepEqual(p.footer, { key: MODULE_QUIZ_KEYS.footer });
});

check('everything done: nothing is next and there is no footer', () => {
  const p = plan([done(1), done(2)], { moduleQuiz: quiz({ status: 'done', bestPercentage: 90 }) });
  assert.equal(p.nextStep, undefined);
  assert.equal(p.footer, null);
  assert.equal(p.quizRow?.isNext, false);
  assert.ok(p.lessons.every(l => !l.isNext));
});

check('lessons unknown (an empty list): the quiz is not next and there is no footer', () => {
  const p = plan([], { lessonsKnown: false });
  assert.equal(p.nextStep, undefined);
  assert.equal(p.footer, null);
  assert.equal(p.quizRow?.isNext, false);
  assert.equal(p.percent, 0);
});

check('a known module with no lessons: the quiz is next', () => {
  assert.deepEqual(plan([]).footer, { key: MODULE_QUIZ_KEYS.footer });
});

check('a lesson without a number: plain "Start" or "Continue"', () => {
  const noNumber = (over: Partial<Lesson>) => lesson(1, { lessonorder: undefined, ...over });
  assert.deepEqual(plan([noNumber({})]).footer, { key: 'cta.start' });
  assert.deepEqual(plan([noNumber({ progress: 10 })]).footer, { key: 'cta.continue' });
});

check('no module quiz: no quiz row, and nothing after the last lesson', () => {
  const p = plan([done(1)], { moduleQuiz: null });
  assert.equal(p.quizRow, null);
  assert.equal(p.footer, null);
});

console.log(`\nlevelPlan: ${passed} checks passed`);
