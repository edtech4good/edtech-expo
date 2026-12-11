/**
 * Where the quizzes are kept on the device: the lesson screen hands the ids
 * of its lesson's quizzes to the prefetch hook, kind 'lesson'; the module
 * screen hands it its level id, kind 'level', only when the module has a quiz.
 *
 * Renders the REAL LessonSelectionScreen and LevelSelectionScreen over
 * react-native-web (see src/components/ui/__tests__/a11yHarness.ts), with the
 * data hooks, router and store stood in for and the prefetch hook recording
 * what it is given. The hook itself is proved in services/__tests__/quizPrefetch.tsx.
 *
 * Plain script run by `tsx` (package.json `test:offlinequiz`). Exits non-zero
 * on the first failure.
 */
import {
  assert,
  check,
  done,
  extra,
  h,
  render,
  services,
  state,
} from '../../../components/ui/__tests__/a11yHarness';

const seen: Array<[string, string[]]> = [];
const scenario: { lesson: any; moduleQuiz: null | object } = { lesson: null, moduleQuiz: null };

services.useQuizPrefetch = (kind: string, ids: string[]) => {
  seen.push([kind, ids]);
};
services.useLesson = () => ({
  fetch: () => undefined,
  clear: () => undefined,
  selectModule: async () => undefined,
  lesson: scenario.lesson,
});
services.useActivityProgress = () => ({
  statusFor: () => 'todo',
  questionCountFor: () => 0,
  unsyncedFor: () => false,
});
services.useLevelSteps = () => ({ stepsFor: () => undefined, lessonQuizUnsyncedFor: () => false, moduleQuiz: scenario.moduleQuiz });
const baseRouter = extra['expo-router'] as any;
extra['expo-router'] = {
  ...baseRouter,
  useLocalSearchParams: () => ({ lessonid: 'ls1', levelid: 'L1' }),
};
extra['@/redux/slices'] = {
  ...(extra['@/redux/slices'] as object),
  getSelectedLesson: () => ({ lessonid: 'ls1' }),
  getSelectedCourse: () => ({}),
};

const lesson = (quizIds: string[], practiceIds: string[] = []) => ({
  lessonid: 'ls1',
  lessonname: 'Lesson name',
  lessonlearnings: [],
  lessonpractices: practiceIds.map((id, i) => ({ lessonpracticeid: id, lessonpracticename: `Practice ${i}`, lessonpracticeorder: i })),
  lessonquizzes: quizIds.map((id, i) => ({ lessonquizid: id, lessonquizname: `Quiz ${i}`, lessonquizorder: i })),
});
const drawLesson = () => {
  seen.length = 0;
  const r = render(h(require('../LessonSelectionScreen').default));
  r.unmount();
};
const drawLevel = () => {
  seen.length = 0;
  const r = render(h(require('../../LevelSelection/LevelSelectionScreen').default));
  r.unmount();
};

check('the lesson screen hands its quizzes\' ids to the prefetch, as lesson quizzes', () => {
  state.isCorporate = true;
  scenario.lesson = lesson(['qa', 'qb']);
  drawLesson();
  assert.ok(seen.length > 0, 'the hook ran');
  assert.deepEqual(seen[seen.length - 1], ['lesson', ['qa', 'qb']]);
});

check('a lesson with no quiz hands over none', () => {
  scenario.lesson = lesson([]);
  drawLesson();
  assert.deepEqual(seen[seen.length - 1], ['lesson', []]);
});

const lastOf = (kind: string) => [...seen].reverse().find(([k]) => k === kind);

check('the lesson screen hands its practices\' ids to the prefetch, as practices', () => {
  state.isCorporate = true;
  scenario.lesson = lesson(['qa'], ['pa', 'pb']);
  drawLesson();
  assert.deepEqual(lastOf('practice'), ['practice', ['pa', 'pb']]);
  assert.deepEqual(lastOf('lesson'), ['lesson', ['qa']], 'the quizzes still go as lesson quizzes');
});

check('a lesson with no practice hands over none; the kids lesson screen prefetches practices too', () => {
  scenario.lesson = lesson(['qa'], []);
  drawLesson();
  assert.deepEqual(lastOf('practice'), ['practice', []]);
  state.isCorporate = false;
  scenario.lesson = lesson([], ['pa']);
  drawLesson();
  assert.deepEqual(lastOf('practice'), ['practice', ['pa']]);
  state.isCorporate = true;
});

check('the kids lesson screen prefetches too', () => {
  state.isCorporate = false;
  scenario.lesson = lesson(['qa']);
  drawLesson();
  assert.deepEqual(seen[seen.length - 1], ['lesson', ['qa']]);
  state.isCorporate = true;
});

check('the module screen hands its level id to the prefetch, as a module quiz, when the module has one', () => {
  scenario.moduleQuiz = { questionCount: 3, status: 'todo', unsynced: false };
  drawLevel();
  assert.deepEqual(seen[seen.length - 1], ['level', ['L1']]);
});

check('a module without a quiz prefetches nothing', () => {
  scenario.moduleQuiz = null;
  drawLevel();
  assert.deepEqual(seen[seen.length - 1], ['level', []]);
});

done();
