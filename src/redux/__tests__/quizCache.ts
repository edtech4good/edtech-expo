/**
 * The quiz question cache (quizCacheSlice): the rows of a lesson quiz or a
 * module quiz as the server sent them, kept on the device so the quiz opens
 * with no connection. Proves: write and read, lesson and module ids kept
 * apart, a re-cache replaces and moves to the back, the cap evicts the
 * least-recently-cached, an empty answer is never stored, a removal, the
 * persisted copy round-trips, the language overlay still works from the
 * persisted copy, a byte budget (UTF-8, measured on a realistic question)
 * keeps the cache small, an unchanged refetch leaves the state untouched, and
 * the cache persists under its OWN key: the root blob is as it was without
 * it, and a failed read of the cache's key cannot touch the root key.
 *
 * Plain script run by `tsx` (package.json `test:offlinequiz`). Exits non-zero
 * on the first failed check.
 */
import assert from 'node:assert/strict';
import { configureStore } from '@reduxjs/toolkit';
import { persistStore } from 'redux-persist';
import {
  getCachedQuiz,
  MAX_CACHED_QUIZ_BYTES,
  MAX_CACHED_QUIZZES,
  quizCacheSlice,
  QuizCacheActions,
  utf8Bytes,
} from '../slices/QuizCacheSlice';
import { persistWhitelist } from '../persistWhitelist';
import { QUIZ_CACHE_PERSIST_KEY } from '../quizCachePersist';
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
  s = cache(s, 'lesson', 'id1', rows(2)); // changed rows (an unchanged refetch is a no-op)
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

check('the cache is in the root reducer, and NOT in the root persist whitelist', () => {
  assert.equal(quizCacheSlice.name, 'quizCache');
  assert.ok(!persistWhitelist.includes(quizCacheSlice.name), 'not in the root blob');
  const { combinedReducers } = require('../CombinedReducers');
  const state = combinedReducers(undefined, { type: '@@init' });
  assert.deepEqual(state.quizCache, { byKey: {}, sizes: {}, order: [] });
  assert.notEqual(QUIZ_CACHE_PERSIST_KEY, 'root');
});

check('unchanged rows already most recent: the state is untouched (nothing to write)', () => {
  const s1 = cache(undefined, 'lesson', 'A', rows(3));
  const s2 = cache(s1, 'lesson', 'A', JSON.parse(JSON.stringify(rows(3))));
  assert.equal(s2, s1, 'the very same state object');
  const s3 = cache(s1, 'lesson', 'A', rows(4));
  assert.notEqual(s3, s1, 'different rows do change it');
});

check('unchanged rows of an older quiz move it to the back, rewriting neither rows nor sizes', () => {
  let s1 = cache(undefined, 'lesson', 'A', rows(3));
  s1 = cache(s1, 'lesson', 'B', rows(1));
  const s2 = cache(s1, 'lesson', 'A', JSON.parse(JSON.stringify(rows(3))));
  assert.deepEqual(s2.order, ['lesson:B', 'lesson:A']);
  assert.equal(s2.byKey, s1.byKey, 'rows not rewritten');
  assert.equal(s2.sizes, s1.sizes, 'sizes not rewritten');
});

check('a quiz the learner keeps opening (unchanged) is never evicted, however many others come', () => {
  let s = cache(undefined, 'lesson', 'hot', rows(2));
  for (let i = 0; i < MAX_CACHED_QUIZZES * 2; i += 1) {
    s = cache(s, 'lesson', `other${i}`, rows(1));
    s = cache(s, 'lesson', 'hot', rows(2)); // an unchanged refetch each time
  }
  assert.ok(getCachedQuiz('lesson', 'hot')(root(s)), 'still kept');
  assert.equal(s.order.length, MAX_CACHED_QUIZZES);
});

check('utf8Bytes counts bytes, as the platform stores them (Khmer 3, emoji 4)', () => {
  for (const text of ['abc', 'é', 'ក្មេង', '{"a":"សួស្តី"}', 'x😀y', '']) {
    assert.equal(utf8Bytes(text), Buffer.byteLength(text, 'utf8'), text);
  }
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

// A question as the API sends it: the question and its questionobject copy, four options
// with Khmer translations and an audio file each, heading audio, feedback, a translation map.
const khmerRun = (n: number, from: number) =>
  String.fromCodePoint(...Array.from({ length: n }, (_, i) => from + (i % 60)));
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const realisticQuestion = (n: number) => {
  const options = [0, 1, 2, 3].map(i => ({
    questionoptionid: uuid(n * 10 + i),
    questionoptiontext: `Option ${i} of question ${n}, long enough to be a sentence`,
    questionoptionsequence: i,
    questionoptioniscorrect: i === 1,
    questionassociate: null,
    questionoptionfile: {
      fileext: 'mp3',
      filename: `${uuid(n * 100 + i)}.mp3`,
      filetype: 2,
      fileurl: `https://media.example.test/audio/${uuid(n * 100 + i)}.mp3`,
    },
  }));
  const shape = () => ({
    questiontext: `Which statement about topic ${n} is correct? Read each answer carefully.`,
    questionheading: {
      headingtext: `Heading ${n}`,
      headingfile: { fileext: 'mp3', filename: `${uuid(n * 100 + 9)}.mp3`, filetype: 2, fileurl: `https://media.example.test/audio/${uuid(n * 100 + 9)}.mp3` },
    },
    questionoptions: options,
    questiondistractors: [],
    questionfeedback: { correctmessage: `Well done on ${n}`, incorrectmessage: `Try again on ${n}` },
    questionfile: null,
  });
  const km: Record<string, string> = { headingtext: khmerRun(40, 0x1780), 'feedback.correctmessage': khmerRun(30, 0x1790), 'feedback.incorrectmessage': khmerRun(30, 0x17a0) };
  for (const o of options) km[`questionoptiontext.${o.questionoptionid}`] = khmerRun(45, 0x1780 + (n % 7));
  return { questionid: uuid(n), templatetypeid: 1, ...shape(), questionobject: shape(), contentlanguage: 'en', translations: { km } };
};
const realisticRows = (count: number, tag = 0) =>
  Array.from({ length: count }, (_, i) => ({
    lessonquizid: uuid(900 + tag),
    lessonquizquestionid: uuid(1000 + i),
    lessonquizquestionorder: i,
    lessonquizquestionstatus: true,
    questionid: uuid(i),
    question: realisticQuestion(i),
  }));

check('the cache is held to a byte budget (UTF-8), least-recently-cached first, on realistic questions', () => {
  const perQuestion = utf8Bytes(JSON.stringify(realisticRows(1)));
  const entry = utf8Bytes(JSON.stringify(realisticRows(10)));
  console.log(`realistic question: ${perQuestion} bytes; a 10-question quiz: ${entry} bytes; budget ${MAX_CACHED_QUIZ_BYTES} bytes (about ${Math.floor(MAX_CACHED_QUIZ_BYTES / perQuestion)} questions)`);
  assert.ok(perQuestion > 3000 && perQuestion < 8000, `a realistic question is 3 to 8 KB (was ${perQuestion})`);
  let s: any;
  for (let i = 0; i < MAX_CACHED_QUIZZES; i += 1) s = cache(s, 'lesson', `q${i}`, realisticRows(10, i));
  const total = Object.values(s.sizes as Record<string, number>).reduce((a, b) => a + b, 0);
  assert.ok(total <= MAX_CACHED_QUIZ_BYTES, `kept ${total} bytes, budget ${MAX_CACHED_QUIZ_BYTES}`);
  assert.ok(s.order.length < MAX_CACHED_QUIZZES, 'the byte budget bit before the count cap');
  assert.equal(getCachedQuiz('lesson', 'q0')(root(s)), undefined, 'the oldest went');
  assert.ok(getCachedQuiz('lesson', `q${MAX_CACHED_QUIZZES - 1}`)(root(s)), 'the newest stays');
  // The stored size is the real UTF-8 size of what is kept, summed over everything kept.
  const real = s.order.reduce((sum: number, k: string) => sum + utf8Bytes(JSON.stringify(s.byKey[k])), 0);
  assert.equal(real, total);
  assert.ok(utf8Bytes(JSON.stringify(s.byKey)) <= MAX_CACHED_QUIZ_BYTES + 2048, 'and the blob itself stays near the budget');
});

check('a quiz bigger than the whole budget is not kept, and an older copy of it goes', () => {
  let s = cache(undefined, 'lesson', 'BIG', realisticRows(2));
  s = cache(s, 'lesson', 'OTHER', realisticRows(2, 1));
  s = cache(s, 'lesson', 'BIG', realisticRows(200));
  assert.equal(getCachedQuiz('lesson', 'BIG')(root(s)), undefined);
  assert.ok(getCachedQuiz('lesson', 'OTHER')(root(s)), 'the others are not sacrificed for it');
  assert.deepEqual(s.order, ['lesson:OTHER']);
});

// ---- persistence: its own key, apart from the root blob -------------------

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

let running = '(none yet)';
setTimeout(() => {
  console.error(`TIMEOUT: a check never settled: ${running}`);
  process.exit(1);
}, 60000);

async function persistChecks() {
  running = 'persistence';
  {
    const storage = memoryStorage();
    const { store, persistor } = await bootstrap(storage);
    (store as any).dispatch(LessonCacheActions.cacheLesson({ lessonid: 'ls1' } as any));
    (store as any).dispatch(QuizCacheActions.cacheQuiz({ kind: 'lesson', id: 'A', rows: realisticRows(2) as any }));
    await wait(50);
    await persistor.flush();
    const rootBlob = JSON.parse(storage.data['persist:root']);
    assert.ok(!('quizCache' in rootBlob), 'the root blob does not hold the quiz cache');
    assert.ok('lessonCache' in rootBlob, 'the root blob still holds what it held');
    assert.deepEqual(
      Object.keys(rootBlob).filter(k => k !== '_persist').every(k => persistWhitelist.includes(k)),
      true,
      'only whitelisted slices are in the root blob',
    );
    const quizBlob = JSON.parse(storage.data[`persist:${QUIZ_CACHE_PERSIST_KEY}`]);
    assert.ok(JSON.parse(quizBlob.byKey)['lesson:A'], 'the quiz cache is written under its own key');
    passed += 1;
  }
  {
    // Restart: both keys come back.
    const storage = memoryStorage();
    const first = await bootstrap(storage);
    (first.store as any).dispatch(QuizCacheActions.cacheQuiz({ kind: 'level', id: 'L', rows: realisticRows(2) as any }));
    (first.store as any).dispatch(LessonCacheActions.cacheLesson({ lessonid: 'ls1' } as any));
    await wait(50);
    await first.persistor.flush();
    const second = await bootstrap(memoryStorage({ ...storage.data }));
    const st = (second.store as any).getState();
    assert.equal(getCachedQuiz('level', 'L')(st)?.length, 2, 'the quiz cache is back after a restart');
    assert.ok(st.lessonCache.byId.ls1, 'and the root slices');
    passed += 1;
  }
  {
    // A read slower than redux-persist's default 5 s timeout must not rehydrate empty
    // nor write the emptiness back. Timers run 100x faster here, the 6 s read and the
    // 5 s default alike, so the order of events is the real one.
    running = 'slow read';
    const realSetTimeout = global.setTimeout;
    (global as any).setTimeout = (f: any, ms?: number, ...a: any[]) =>
      realSetTimeout(f, ms !== undefined && ms >= 1000 ? ms / 100 : ms, ...a);
    try {
      const quizRows = realisticRows(2);
      const seedQuiz = JSON.stringify({
        byKey: JSON.stringify({ 'lesson:A': quizRows }),
        sizes: JSON.stringify({ 'lesson:A': utf8Bytes(JSON.stringify(quizRows)) }),
        order: JSON.stringify(['lesson:A']),
        _persist: JSON.stringify({ version: 1, rehydrated: true }),
      });
      const seedRoot = JSON.stringify({
        lessonCache: JSON.stringify({ byId: { ls1: { lessonid: 'ls1' } }, order: ['ls1'] }),
        _persist: JSON.stringify({ version: 1, rehydrated: true }),
      });
      const base = memoryStorage({ 'persist:root': seedRoot, 'persist:quizCache': seedQuiz });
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
      assert.equal(getCachedQuiz('lesson', 'A')(st)?.length, 2, 'the quiz cache was restored, not emptied');
      assert.ok(st.lessonCache.byId.ls1, 'and the root slices');
      assert.ok(JSON.parse(JSON.parse(base.data['persist:quizCache']).byKey)['lesson:A'], 'the quiz cache on disk is intact');
      assert.ok(JSON.parse(JSON.parse(base.data['persist:root']).lessonCache).byId.ls1, 'the root key on disk is intact');
      passed += 1;
    } finally {
      (global as any).setTimeout = realSetTimeout;
    }
  }
  running = 'failed reads';
  for (const [label, failGet, seedQuiz] of [
    ['the cache key cannot be read', (k: string) => k === 'persist:quizCache', undefined],
    ['the cache key holds unreadable data', () => false, '{not json'],
  ] as const) {
    // A failed read of the cache's key leaves the root key, and what it restores, alone.
    const seedRoot = JSON.stringify({
      lessonCache: JSON.stringify({ byId: { ls1: { lessonid: 'ls1' } }, order: ['ls1'] }),
      pendingResult: JSON.stringify({ items: ['keep-me'] }),
      _persist: JSON.stringify({ version: 1, rehydrated: true }),
    });
    const seed: Record<string, string> = { 'persist:root': seedRoot };
    if (seedQuiz) seed['persist:quizCache'] = seedQuiz;
    const storage = memoryStorage(seed, failGet);
    const { store, persistor } = await bootstrap(storage);
    await wait(50);
    await persistor.flush();
    const st = (store as any).getState();
    assert.ok(st.lessonCache.byId.ls1, `${label}: the root slices were restored`);
    assert.deepEqual(st.quizCache.byKey, {}, `${label}: the cache starts empty`);
    const rootAfter = JSON.parse(storage.data['persist:root']);
    assert.ok(JSON.parse(rootAfter.lessonCache).byId.ls1, `${label}: the root key still holds the lesson cache`);
    assert.deepEqual(JSON.parse(rootAfter.pendingResult), { items: ['keep-me'] }, `${label}: and the queue slice`);
    passed += 1;
  }
}

persistChecks()
  .then(() => {
    console.log(`quizCache: ${passed} checks passed`);
    process.exit(0);
  })
  .catch(e => {
    console.error('FAIL persistence', e);
    process.exit(1);
  });
