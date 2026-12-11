/**
 * Practices in their own question cache (practiceCacheSlice: the same reducer
 * as the quiz cache, a second instance, persisted under its OWN key): the rows
 * of GET question/practice/:id as the server sent them, kept so a practice
 * opens with no connection.
 *
 * Proves: write and read; the practice cache holds only practices and the quiz
 * cache only quizzes (a wrong-kind write is ignored); a removal (what a 404
 * triggers); an empty answer is never stored; the language overlay works from
 * the persisted copy; each cache has its OWN byte budget and count cap, so
 * filling the practice cache to its budget leaves every quiz in place and the
 * reverse; practice entries left in a quiz row by an earlier shape are dropped
 * and cost it nothing; the two rows round-trip through persistence
 * independently; and a failed, unreadable or slow read of either row cannot
 * empty the root blob (the session, the unsent results).
 *
 * Plain script run by `tsx` (package.json `test:offlinepractice`). Exits
 * non-zero on the first failed check.
 */
import assert from 'node:assert/strict';
import { configureStore } from '@reduxjs/toolkit';
import { persistStore } from 'redux-persist';
import {
  getCachedQuiz,
  MAX_CACHED_QUIZ_BYTES,
  MAX_CACHED_QUIZZES,
  practiceCacheSlice,
  PracticeCacheActions,
  quizCacheSlice,
  QuizCacheActions,
  utf8Bytes,
} from '../slices/QuizCacheSlice';
import { persistWhitelist } from '../persistWhitelist';
import { PRACTICE_CACHE_PERSIST_KEY, QUIZ_CACHE_PERSIST_KEY } from '../quizCachePersist';
import { buildRootReducer } from '../rootPersist';
import { lessonCacheSlice, LessonCacheActions } from '../slices/LessonCacheSlice';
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

// A question the weight of a realistic one (about 5.8 KB with Khmer text and audio URLs).
const heavy = (n: number) => ({ ...(choiceQuestion(n) as object), pad: 'x'.repeat(4000) });
const practiceRows = (n: number, question: unknown = choiceQuestion()) =>
  Array.from({ length: n }, (_, i) => ({
    lessonpracticeid: 'p',
    lessonpracticequestionid: `lpq${i}`,
    lessonpracticequestionorder: i,
    questionid: `q${i}`,
    question,
  }));
const quizRows = (n: number, question: unknown = choiceQuestion()) =>
  Array.from({ length: n }, (_, i) => ({
    lessonquizid: 'q',
    lessonquizquestionid: `lqq${i}`,
    lessonquizquestionorder: i,
    questionid: `q${i}`,
    question,
  }));
const heavyPractice = (n: number) => practiceRows(n, heavy(1));
const heavyQuiz = (n: number) => quizRows(n, heavy(1));

const reducePractice = (s: any, a: any) => practiceCacheSlice.reducer(s, a);
const reduceQuiz = (s: any, a: any) => quizCacheSlice.reducer(s, a);
const cachePractice = (s: any, id: string, r: unknown[]) =>
  reducePractice(s, PracticeCacheActions.cacheQuiz({ kind: 'practice', id, rows: r as any }));
const cacheQuiz = (s: any, kind: 'lesson' | 'level', id: string, r: unknown[]) =>
  reduceQuiz(s, QuizCacheActions.cacheQuiz({ kind, id, rows: r as any }));
const root = (practice: any, quiz?: any): any => ({ practiceCache: practice, quizCache: quiz });

check('a cached practice reads back, and an unknown one reads undefined', () => {
  const s = cachePractice(undefined, 'A', practiceRows(2));
  assert.equal(getCachedQuiz('practice', 'A')(root(s))?.length, 2);
  assert.equal(getCachedQuiz('practice', 'B')(root(s)), undefined);
  assert.equal(getCachedQuiz('practice', undefined)(root(s)), undefined);
});

check('a practice and a lesson quiz with the same id are two entries in two caches', () => {
  const p = cachePractice(undefined, 'X', practiceRows(1));
  const q = cacheQuiz(undefined, 'lesson', 'X', quizRows(2));
  assert.equal(getCachedQuiz('practice', 'X')(root(p, q))?.length, 1);
  assert.equal(getCachedQuiz('lesson', 'X')(root(p, q))?.length, 2);
  assert.deepEqual(p.order, ['practice:X']);
  assert.deepEqual(q.order, ['lesson:X']);
});

check('each cache keeps only its own kinds: a wrong-kind write is ignored', () => {
  const p = reducePractice(undefined, PracticeCacheActions.cacheQuiz({ kind: 'lesson', id: 'A', rows: quizRows(1) as any }));
  assert.equal(p.order.length, 0);
  const q = reduceQuiz(undefined, QuizCacheActions.cacheQuiz({ kind: 'practice', id: 'A', rows: practiceRows(1) as any }));
  assert.equal(q.order.length, 0);
});

check('caching a practice again replaces its rows', () => {
  let s = cachePractice(undefined, 'A', practiceRows(1));
  s = cachePractice(s, 'A', practiceRows(4));
  assert.equal(getCachedQuiz('practice', 'A')(root(s))?.length, 4);
  assert.deepEqual(s.order, ['practice:A']);
});

check('an empty answer or a missing id is never stored', () => {
  assert.equal(cachePractice(undefined, 'A', []).order.length, 0);
  assert.equal(cachePractice(undefined, '', practiceRows(1)).order.length, 0);
});

check('removing drops the practice and its place in the order (what a 404 does)', () => {
  let s = cachePractice(undefined, 'A', practiceRows(2));
  s = cachePractice(s, 'B', practiceRows(2));
  s = reducePractice(s, PracticeCacheActions.removeCachedQuiz({ kind: 'practice', id: 'A' }));
  assert.equal(getCachedQuiz('practice', 'A')(root(s)), undefined);
  assert.ok(getCachedQuiz('practice', 'B')(root(s)));
  assert.deepEqual(s.order, ['practice:B']);
  assert.equal(s.sizes['practice:A'], undefined);
});

check('the persisted copy round-trips through JSON, and the language overlay works from it', () => {
  const s = cachePractice(undefined, 'A', practiceRows(1, choiceQuestion(1, CHOICE_KM)));
  const stored = JSON.parse(JSON.stringify(s));
  const raw = getCachedQuiz('practice', 'A')(root(stored)) as any[];
  const km = overlayQuestionRows(raw as any, 'km') as any[];
  const en = overlayQuestionRows(raw as any, 'en') as any[];
  assert.equal(km[0].question.questionobject.questionheading.headingtext, CHOICE_KM.headingtext);
  assert.equal(en[0].question.questionobject.questionheading.headingtext, 'Larger');
});

const entryBytes = utf8Bytes(JSON.stringify(heavyPractice(10)));
const sumSizes = (s: any) => s.order.reduce((sum: number, k: string) => sum + s.sizes[k], 0);

check('filling the practice cache to its budget leaves every quiz in place', () => {
  let quizzes: any;
  for (let i = 0; i < 6; i += 1) quizzes = cacheQuiz(quizzes, 'lesson', `Q${i}`, heavyQuiz(10));
  const quizBefore = JSON.stringify(quizzes);
  let practices: any;
  for (let i = 0; i < 40; i += 1) practices = cachePractice(practices, `P${i}`, heavyPractice(10));
  const total = sumSizes(practices);
  console.log(
    `practice row at its budget: ${practices.order.length} practices of 10 questions (${entryBytes} bytes each), ${total} bytes of rows (budget ${MAX_CACHED_QUIZ_BYTES}); ` +
      `persisted blob ${utf8Bytes(JSON.stringify(practices.byKey))} bytes of rows; count cap ${MAX_CACHED_QUIZZES}`,
  );
  assert.ok(total <= MAX_CACHED_QUIZ_BYTES, `practice row inside its budget (${total})`);
  assert.ok(practices.order.length < 40, 'the budget evicted the oldest practices');
  assert.equal(getCachedQuiz('practice', 'P0')(root(practices, quizzes)), undefined, 'the oldest practice went');
  assert.ok(getCachedQuiz('practice', 'P39')(root(practices, quizzes)), 'the newest stays');
  // The quiz state is the very object it was: nothing practice did touched it.
  assert.equal(JSON.stringify(quizzes), quizBefore);
  for (let i = 0; i < 6; i += 1) assert.ok(getCachedQuiz('lesson', `Q${i}`)(root(practices, quizzes)), `quiz Q${i} stays`);
});

check('filling the quiz cache to its budget leaves every practice in place', () => {
  let practices: any;
  for (let i = 0; i < 6; i += 1) practices = cachePractice(practices, `P${i}`, heavyPractice(10));
  const practiceBefore = JSON.stringify(practices);
  let quizzes: any;
  for (let i = 0; i < 40; i += 1) quizzes = cacheQuiz(quizzes, i % 2 ? 'level' : 'lesson', `Q${i}`, heavyQuiz(10));
  assert.ok(sumSizes(quizzes) <= MAX_CACHED_QUIZ_BYTES);
  assert.ok(quizzes.order.length < 40, 'the quiz budget evicted the oldest quizzes');
  assert.equal(JSON.stringify(practices), practiceBefore);
  for (let i = 0; i < 6; i += 1) assert.ok(getCachedQuiz('practice', `P${i}`)(root(practices, quizzes)), `practice P${i} stays`);
});

check('each cache has its own count cap', () => {
  let s: any;
  for (let i = 0; i < MAX_CACHED_QUIZZES + 3; i += 1) s = cachePractice(s, `S${i}`, practiceRows(1, { t: 1 }));
  assert.equal(s.order.length, MAX_CACHED_QUIZZES);
  assert.equal(getCachedQuiz('practice', 'S0')(root(s)), undefined);
  assert.ok(getCachedQuiz('practice', `S${MAX_CACHED_QUIZZES + 2}`)(root(s)));
});

check('practice entries left in a quiz row by an earlier shape cost the quiz cache nothing and are dropped', () => {
  const stale = practiceRows(10, heavy(1));
  const old: any = {
    byKey: { 'practice:Z': stale, 'lesson:A': quizRows(1) },
    sizes: { 'practice:Z': utf8Bytes(JSON.stringify(stale)), 'lesson:A': utf8Bytes(JSON.stringify(quizRows(1))) },
    order: ['practice:Z', 'lesson:A'],
  };
  assert.equal(getCachedQuiz('lesson', 'A')(root(undefined, old))?.length, 1, 'quizzes still read');
  assert.equal(getCachedQuiz('practice', 'Z')(root(undefined, old)), undefined, 'a practice never reads from the quiz row');
  const next = cacheQuiz(old, 'lesson', 'B', quizRows(1));
  assert.deepEqual(next.order, ['lesson:A', 'lesson:B']);
  assert.equal(next.byKey['practice:Z'], undefined);
  assert.equal(next.sizes['practice:Z'], undefined);
});

// ---- persistence: each row under its own key, apart from the root blob ---------

const memoryStorage = (seed: Record<string, string> = {}, failGet: (key: string) => boolean = () => false) => {
  const data: Record<string, string> = { ...seed };
  return {
    data,
    getItem: async (k: string) => {
      if (failGet(k)) throw new Error('read failed');
      return data[k] ?? null;
    },
    setItem: async (k: string, v: string) => {
      data[k] = v;
    },
    removeItem: async (k: string) => {
      delete data[k];
    },
  };
};
const bootstrap = (storage: ReturnType<typeof memoryStorage>) => {
  const reducer = buildRootReducer(storage);
  const store = configureStore({ reducer, middleware: g => g({ serializableCheck: false, immutableCheck: false }) });
  const persistor = persistStore(store);
  return new Promise<{ store: typeof store; persistor: typeof persistor }>(resolve => {
    const done = () => persistor.getState().bootstrapped && resolve({ store, persistor });
    persistor.subscribe(done);
    done();
  });
};
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
const rootSeed = () =>
  JSON.stringify({
    lessonCache: JSON.stringify({ byId: { ls1: { lessonid: 'ls1' } }, order: ['ls1'] }),
    pendingResult: JSON.stringify({ items: ['keep-me'] }),
    _persist: JSON.stringify({ version: 1, rehydrated: true }),
  });
const rowSeed = (kind: 'lesson' | 'practice', id: string, rows: unknown[]) =>
  JSON.stringify({
    byKey: JSON.stringify({ [`${kind}:${id}`]: rows }),
    sizes: JSON.stringify({ [`${kind}:${id}`]: utf8Bytes(JSON.stringify(rows)) }),
    order: JSON.stringify([`${kind}:${id}`]),
    _persist: JSON.stringify({ version: 1, rehydrated: true }),
  });

let running = '(none yet)';
setTimeout(() => {
  console.error(`TIMEOUT: a check never settled: ${running}`);
  process.exit(1);
}, 60000);

async function persistChecks() {
  running = 'two rows written';
  {
    const storage = memoryStorage();
    const { store, persistor } = await bootstrap(storage);
    (store as any).dispatch(LessonCacheActions.cacheLesson({ lessonid: 'ls1' } as any));
    (store as any).dispatch(QuizCacheActions.cacheQuiz({ kind: 'lesson', id: 'A', rows: quizRows(2) as any }));
    (store as any).dispatch(PracticeCacheActions.cacheQuiz({ kind: 'practice', id: 'P', rows: practiceRows(2) as any }));
    await wait(50);
    await persistor.flush();
    const rootBlob = JSON.parse(storage.data['persist:root']);
    assert.ok(!('quizCache' in rootBlob) && !('practiceCache' in rootBlob), 'the root blob holds neither cache');
    assert.ok('lessonCache' in rootBlob);
    assert.ok(Object.keys(rootBlob).filter(k => k !== '_persist').every(k => persistWhitelist.includes(k)));
    const quizBlob = JSON.parse(storage.data[`persist:${QUIZ_CACHE_PERSIST_KEY}`]);
    const practiceBlob = JSON.parse(storage.data[`persist:${PRACTICE_CACHE_PERSIST_KEY}`]);
    assert.deepEqual(Object.keys(JSON.parse(quizBlob.byKey)), ['lesson:A'], 'the quiz row holds only the quiz');
    assert.deepEqual(Object.keys(JSON.parse(practiceBlob.byKey)), ['practice:P'], 'the practice row holds only the practice');
    passed += 1;
  }
  running = 'restart';
  {
    const storage = memoryStorage();
    const first = await bootstrap(storage);
    (first.store as any).dispatch(QuizCacheActions.cacheQuiz({ kind: 'level', id: 'L', rows: quizRows(2) as any }));
    (first.store as any).dispatch(PracticeCacheActions.cacheQuiz({ kind: 'practice', id: 'P', rows: practiceRows(3) as any }));
    await wait(50);
    await first.persistor.flush();
    // Only the practice row comes back when the quiz row is gone, and the reverse.
    for (const [gone, kept] of [
      [QUIZ_CACHE_PERSIST_KEY, 'practice'],
      [PRACTICE_CACHE_PERSIST_KEY, 'level'],
    ] as const) {
      const copy = { ...storage.data };
      delete copy[`persist:${gone}`];
      const second = await bootstrap(memoryStorage(copy));
      const st = (second.store as any).getState();
      if (kept === 'practice') {
        assert.equal(getCachedQuiz('practice', 'P')(st)?.length, 3, 'practice row back');
        assert.equal(getCachedQuiz('level', 'L')(st), undefined);
      } else {
        assert.equal(getCachedQuiz('level', 'L')(st)?.length, 2, 'quiz row back');
        assert.equal(getCachedQuiz('practice', 'P')(st), undefined);
      }
    }
    const both = await bootstrap(memoryStorage({ ...storage.data }));
    const st = (both.store as any).getState();
    assert.equal(getCachedQuiz('level', 'L')(st)?.length, 2);
    assert.equal(getCachedQuiz('practice', 'P')(st)?.length, 3);
    passed += 1;
  }
  running = 'slow read';
  {
    // A read slower than redux-persist's default 5 s timeout must rehydrate neither row empty
    // nor write the emptiness back. Timers run 100x faster here.
    const realSetTimeout = global.setTimeout;
    (global as any).setTimeout = (f: any, ms?: number, ...a: any[]) =>
      realSetTimeout(f, ms !== undefined && ms >= 1000 ? ms / 100 : ms, ...a);
    try {
      const base = memoryStorage({
        'persist:root': rootSeed(),
        [`persist:${PRACTICE_CACHE_PERSIST_KEY}`]: rowSeed('practice', 'P', practiceRows(2)),
        [`persist:${QUIZ_CACHE_PERSIST_KEY}`]: rowSeed('lesson', 'A', quizRows(2)),
      });
      const slow = {
        ...base,
        getItem: async (k: string) => {
          await new Promise(r => setTimeout(r, 6000));
          return base.getItem(k);
        },
      };
      const { store, persistor } = await bootstrap(slow as any);
      await new Promise(r => setTimeout(r, 6000));
      await persistor.flush();
      const st = (store as any).getState();
      assert.equal(getCachedQuiz('practice', 'P')(st)?.length, 2, 'the practice row was restored, not emptied');
      assert.equal(getCachedQuiz('lesson', 'A')(st)?.length, 2, 'and the quiz row');
      assert.ok(JSON.parse(JSON.parse(base.data[`persist:${PRACTICE_CACHE_PERSIST_KEY}`]).byKey)['practice:P'], 'the practice row on disk is intact');
      assert.ok(JSON.parse(JSON.parse(base.data['persist:root']).lessonCache).byId.ls1, 'the root key on disk is intact');
      passed += 1;
    } finally {
      (global as any).setTimeout = realSetTimeout;
    }
  }
  running = 'failed reads';
  for (const key of [PRACTICE_CACHE_PERSIST_KEY, QUIZ_CACHE_PERSIST_KEY]) {
    const other = key === PRACTICE_CACHE_PERSIST_KEY ? QUIZ_CACHE_PERSIST_KEY : PRACTICE_CACHE_PERSIST_KEY;
    for (const [label, failGet, seedBad] of [
      ['cannot be read', (k: string) => k === `persist:${key}`, undefined],
      ['holds unreadable data', () => false, '{not json'],
    ] as const) {
      const seed: Record<string, string> = {
        'persist:root': rootSeed(),
        [`persist:${other}`]: other === PRACTICE_CACHE_PERSIST_KEY ? rowSeed('practice', 'P', practiceRows(1)) : rowSeed('lesson', 'A', quizRows(1)),
      };
      if (seedBad) seed[`persist:${key}`] = seedBad;
      const storage = memoryStorage(seed, failGet);
      const { store, persistor } = await bootstrap(storage);
      await wait(50);
      await persistor.flush();
      const st = (store as any).getState();
      const name = key === PRACTICE_CACHE_PERSIST_KEY ? 'practiceCache' : 'quizCache';
      const otherName = name === 'practiceCache' ? 'quizCache' : 'practiceCache';
      assert.deepEqual(st[name].byKey, {}, `${key} ${label}: that row starts empty`);
      assert.equal(Object.keys(st[otherName].byKey).length, 1, `${key} ${label}: the other row is untouched`);
      assert.ok(st.lessonCache.byId.ls1, `${key} ${label}: the root slices were restored`);
      const rootAfter = JSON.parse(storage.data['persist:root']);
      assert.ok(JSON.parse(rootAfter.lessonCache).byId.ls1, `${key} ${label}: the root key still holds the lesson cache`);
      assert.deepEqual(JSON.parse(rootAfter.pendingResult), { items: ['keep-me'] }, `${key} ${label}: and the queue slice`);
      passed += 1;
    }
  }
}

persistChecks()
  .then(() => {
    console.log(`practiceCache: ${passed} checks passed`);
    process.exit(0);
  })
  .catch(e => {
    console.error('FAIL persistence', e);
    process.exit(1);
  });
