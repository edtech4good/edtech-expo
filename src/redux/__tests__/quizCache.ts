/**
 * The quiz question cache (quizCacheSlice): the rows of a lesson quiz or a
 * module quiz as the server sent them, kept on the device so the quiz opens
 * with no connection. Proves: write and read, lesson and module ids kept
 * apart, a re-cache replaces and moves to the back, the cap evicts the
 * least-recently-cached, an empty answer is never stored, a removal, the
 * persisted copy round-trips (and is on the persist whitelist and in the
 * root reducer), the language overlay still works from the persisted copy,
 * and an entry weighs about what the slice comment says.
 *
 * Plain script run by `tsx` (package.json `test:offlinequiz`). Exits non-zero
 * on the first failed check.
 */
import assert from 'node:assert/strict';
import {
  getCachedQuiz,
  MAX_CACHED_QUIZZES,
  quizCacheSlice,
  QuizCacheActions,
} from '../slices/QuizCacheSlice';
import { persistWhitelist } from '../persistWhitelist';
import { overlayQuestionRows } from '../../transforms/Content';
import { choiceQuestion, CHOICE_KM } from '../../transforms/__tests__/contentFixtures';

let passed = 0;
function check(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
  } catch (e) {
    console.error(`FAIL ${name}`);
    throw e;
  }
}

const reduce = (state: any, action: any) => quizCacheSlice.reducer(state, action);
const rows = (n: number, question: unknown = choiceQuestion()) =>
  Array.from({ length: n }, (_, i) => ({
    lessonquizid: 'q',
    lessonquizquestionid: `lqq${i}`,
    lessonquizquestionorder: i,
    questionid: `q${i}`,
    question,
  }));
const root = (s: any): any => ({ quizCache: s });
const cache = (s: any, kind: 'lesson' | 'level', id: string, r: unknown[]) =>
  reduce(s, QuizCacheActions.cacheQuiz({ kind, id, rows: r as any }));

check('a cached quiz reads back, and an unknown one reads undefined', () => {
  const s = cache(undefined, 'lesson', 'A', rows(2));
  assert.equal(getCachedQuiz('lesson', 'A')(root(s))?.length, 2);
  assert.equal(getCachedQuiz('lesson', 'B')(root(s)), undefined);
  assert.equal(getCachedQuiz('lesson', undefined)(root(s)), undefined);
});

check('a lesson quiz and a module quiz with the same id are two entries', () => {
  let s = cache(undefined, 'lesson', 'X', rows(1));
  s = cache(s, 'level', 'X', rows(3));
  assert.equal(getCachedQuiz('lesson', 'X')(root(s))?.length, 1);
  assert.equal(getCachedQuiz('level', 'X')(root(s))?.length, 3);
});

check('caching again replaces the rows and moves the quiz to the back', () => {
  let s = cache(undefined, 'lesson', 'A', rows(1));
  s = cache(s, 'lesson', 'B', rows(1));
  s = cache(s, 'lesson', 'A', rows(4));
  assert.deepEqual(s.order, ['lesson:B', 'lesson:A']);
  assert.equal(getCachedQuiz('lesson', 'A')(root(s))?.length, 4);
});

check('the cap evicts the least-recently-cached quiz, and only that one', () => {
  let s: any;
  for (let i = 0; i < MAX_CACHED_QUIZZES + 1; i += 1) s = cache(s, 'lesson', `id${i}`, rows(1));
  assert.equal(s.order.length, MAX_CACHED_QUIZZES);
  assert.equal(Object.keys(s.byKey).length, MAX_CACHED_QUIZZES);
  assert.equal(getCachedQuiz('lesson', 'id0')(root(s)), undefined, 'the oldest is gone');
  assert.ok(getCachedQuiz('lesson', 'id1')(root(s)), 'the next oldest stays');
  assert.ok(getCachedQuiz('lesson', `id${MAX_CACHED_QUIZZES}`)(root(s)), 'the newest stays');
  // Touching an old one saves it from the next eviction.
  s = cache(s, 'lesson', 'id1', rows(1));
  s = cache(s, 'lesson', 'extra', rows(1));
  assert.ok(getCachedQuiz('lesson', 'id1')(root(s)), 're-cached id1 survives');
  assert.equal(getCachedQuiz('lesson', 'id2')(root(s)), undefined, 'id2 went instead');
});

check('an empty answer or a missing id is never stored', () => {
  let s = cache(undefined, 'lesson', 'A', rows(2));
  s = cache(s, 'lesson', 'A', []);
  assert.equal(getCachedQuiz('lesson', 'A')(root(s))?.length, 2, 'an empty list does not wipe a copy');
  s = cache(s, 'lesson', '', rows(2));
  assert.deepEqual(s.order, ['lesson:A']);
});

check('removing drops the entry and its place in the order', () => {
  let s = cache(undefined, 'level', 'L', rows(2));
  s = cache(s, 'lesson', 'A', rows(2));
  s = reduce(s, QuizCacheActions.removeCachedQuiz({ kind: 'level', id: 'L' }));
  assert.equal(getCachedQuiz('level', 'L')(root(s)), undefined);
  assert.deepEqual(s.order, ['lesson:A']);
});

check('the persisted copy round-trips through JSON, as redux-persist writes it', () => {
  let s = cache(undefined, 'level', 'L', rows(3, choiceQuestion(1, CHOICE_KM)));
  s = cache(s, 'lesson', 'A', rows(2));
  const back = JSON.parse(JSON.stringify(s));
  assert.deepEqual(back, s);
  assert.equal(getCachedQuiz('level', 'L')(root(back))?.length, 3);
});

check('the cache is persisted and in the root reducer', () => {
  assert.ok(persistWhitelist.includes(quizCacheSlice.name), 'on the persist whitelist');
  assert.equal(quizCacheSlice.name, 'quizCache');
  const { combinedReducers } = require('../CombinedReducers');
  const state = combinedReducers(undefined, { type: '@@init' });
  assert.deepEqual(state.quizCache, { byKey: {}, order: [] });
});

check('state persisted before the cache existed reads as no copy', () => {
  assert.equal(getCachedQuiz('lesson', 'A')({} as any), undefined);
});

check('language: the persisted rows still show Khmer offline, and English when the language is switched', () => {
  const s = cache(undefined, 'level', 'L', rows(1, choiceQuestion(1, CHOICE_KM)));
  const persisted = JSON.parse(JSON.stringify(s));
  const stored = getCachedQuiz('level', 'L')(root(persisted)) as any[];
  const km = overlayQuestionRows(stored, 'km');
  const en = overlayQuestionRows(stored, 'en');
  assert.equal(km[0].question.questionobject.questionheading.headingtext, CHOICE_KM.headingtext);
  assert.equal(en[0].question.questionobject.questionheading.headingtext, 'Larger');
});

check('a typical entry (10 questions, both languages) weighs about 20 KB; the cap bounds the store', () => {
  const s = cache(undefined, 'lesson', 'A', rows(10, choiceQuestion(1, CHOICE_KM)));
  const bytes = JSON.stringify(s).length;
  console.log(`typical entry (10 choice questions, both languages): ${bytes} bytes; at the cap of ${MAX_CACHED_QUIZZES}: about ${Math.round((bytes * MAX_CACHED_QUIZZES) / 1024)} KB`);
  assert.ok(bytes < 40 * 1024, `an entry under 40 KB (was ${bytes})`);
});

console.log(`quizCache: ${passed} checks passed`);
