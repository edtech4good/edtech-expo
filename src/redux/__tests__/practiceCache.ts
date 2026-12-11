/**
 * Practices in the quiz question cache (quizCacheSlice, kind 'practice'):
 * the rows of GET question/practice/:id as the server sent them, kept so a
 * practice opens with no connection. Proves: write and read, the practice id
 * space is its own (a lesson quiz or module quiz with the same id is another
 * entry), a removal (what a 404 triggers), an empty answer is never stored,
 * practices share the byte budget and the least-recently-cached goes first
 * (measured on a realistic practice), the persisted copy round-trips, and the
 * language overlay still works from it.
 *
 * Plain script run by `tsx` (package.json `test:offlinepractice`). Exits
 * non-zero on the first failed check.
 */
import assert from 'node:assert/strict';
import {
  getCachedQuiz,
  MAX_CACHED_QUIZ_BYTES,
  MAX_CACHED_QUIZZES,
  quizCacheSlice,
  QuizCacheActions,
  utf8Bytes,
} from '../slices/QuizCacheSlice';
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
    lessonpracticeid: 'p',
    lessonpracticequestionid: `lpq${i}`,
    lessonpracticequestionorder: i,
    questionid: `q${i}`,
    question,
  }));
const root = (s: any): any => ({ quizCache: s });
const cache = (s: any, kind: 'lesson' | 'level' | 'practice', id: string, r: unknown[]) =>
  reduce(s, QuizCacheActions.cacheQuiz({ kind, id, rows: r as any }));

check('a cached practice reads back, and an unknown one reads undefined', () => {
  const s = cache(undefined, 'practice', 'A', rows(2));
  assert.equal(getCachedQuiz('practice', 'A')(root(s))?.length, 2);
  assert.equal(getCachedQuiz('practice', 'B')(root(s)), undefined);
  assert.equal(getCachedQuiz('practice', undefined)(root(s)), undefined);
});

check('a practice, a lesson quiz and a module quiz with the same id are three entries', () => {
  let s = cache(undefined, 'practice', 'X', rows(1));
  s = cache(s, 'lesson', 'X', rows(2));
  s = cache(s, 'level', 'X', rows(3));
  assert.equal(getCachedQuiz('practice', 'X')(root(s))?.length, 1);
  assert.equal(getCachedQuiz('lesson', 'X')(root(s))?.length, 2);
  assert.equal(getCachedQuiz('level', 'X')(root(s))?.length, 3);
  assert.deepEqual([...s.order].sort(), ['lesson:X', 'level:X', 'practice:X']);
});

check('caching a practice again replaces its rows', () => {
  let s = cache(undefined, 'practice', 'A', rows(1));
  s = cache(s, 'practice', 'A', rows(4));
  assert.equal(getCachedQuiz('practice', 'A')(root(s))?.length, 4);
  assert.deepEqual(s.order, ['practice:A']);
});

check('an empty answer or a missing id is never stored', () => {
  assert.equal(cache(undefined, 'practice', 'A', []).order.length, 0);
  assert.equal(cache(undefined, 'practice', '', rows(1)).order.length, 0);
});

check('removing drops the practice only (what a 404 does), not the quiz with the same id', () => {
  let s = cache(undefined, 'practice', 'A', rows(2));
  s = cache(s, 'lesson', 'A', rows(2));
  s = reduce(s, QuizCacheActions.removeCachedQuiz({ kind: 'practice', id: 'A' }));
  assert.equal(getCachedQuiz('practice', 'A')(root(s)), undefined);
  assert.equal(getCachedQuiz('lesson', 'A')(root(s))?.length, 2);
  assert.deepEqual(s.order, ['lesson:A']);
  assert.equal(s.sizes['practice:A'], undefined);
});

check('the persisted copy round-trips through JSON, and the language overlay works from it', () => {
  const s = cache(undefined, 'practice', 'A', rows(1, choiceQuestion(1, CHOICE_KM)));
  const stored = JSON.parse(JSON.stringify(s));
  const raw = getCachedQuiz('practice', 'A')(root(stored)) as any[];
  const km = overlayQuestionRows(raw as any, 'km') as any[];
  const en = overlayQuestionRows(raw as any, 'en') as any[];
  assert.equal(km[0].question.questionobject.questionheading.headingtext, CHOICE_KM.headingtext);
  assert.equal(en[0].question.questionobject.questionheading.headingtext, 'Larger');
});

// Typical entry: a practice of ten realistic questions.
const typical = rows(10);
const typicalBytes = utf8Bytes(JSON.stringify(typical));
console.log(
  `a practice of 10 fixture questions (light; the realistic 5.8 KB question is measured in quizCache.ts): ${typicalBytes} bytes; budget ${MAX_CACHED_QUIZ_BYTES} bytes (about ${Math.floor(
    MAX_CACHED_QUIZ_BYTES / (typicalBytes / 10),
  )} questions, ${Math.floor(MAX_CACHED_QUIZ_BYTES / typicalBytes)} such practices); count cap ${MAX_CACHED_QUIZZES}`,
);

check('practices share the byte budget: the least-recently-cached entry goes first, quizzes and practices alike', () => {
  let s: any = cache(undefined, 'lesson', 'Q', rows(10));
  const fit = Math.floor(MAX_CACHED_QUIZ_BYTES / typicalBytes);
  for (let i = 0; i < fit + 2; i += 1) s = cache(s, 'practice', `P${i}`, rows(10));
  const total = s.order.reduce((sum: number, k: string) => sum + s.sizes[k], 0);
  assert.ok(total <= MAX_CACHED_QUIZ_BYTES, `stays inside the budget (${total})`);
  assert.equal(getCachedQuiz('lesson', 'Q')(root(s)), undefined, 'the oldest (the quiz) went first');
  assert.ok(getCachedQuiz('practice', `P${fit + 1}`)(root(s)), 'the newest practice is kept');
  assert.deepEqual(Object.keys(s.byKey).sort(), [...s.order].sort(), 'rows and order agree');
});

check('small practices are held by the count cap', () => {
  let s: any;
  for (let i = 0; i < MAX_CACHED_QUIZZES + 3; i += 1) s = cache(s, 'practice', `S${i}`, rows(1, { t: 1 }));
  assert.equal(s.order.length, MAX_CACHED_QUIZZES);
  assert.equal(getCachedQuiz('practice', 'S0')(root(s)), undefined);
  assert.ok(getCachedQuiz('practice', `S${MAX_CACHED_QUIZZES + 2}`)(root(s)));
});

console.log(`practiceCache: ${passed} checks passed`);
