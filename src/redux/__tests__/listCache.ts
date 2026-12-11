/**
 * The list cache (listCacheSlice): the curricula, grades, modules and the
 * lessons of a module as the server sent them, kept per learner on the device
 * so Home and the lists open with no connection. Proves: write and read for
 * each list; one learner's lists are never read for another; the cap on other
 * learners (the current one plus MAX_OTHER_USERS, least recently used first);
 * each per-parent map is capped with least-recently-written eviction; an
 * unchanged refetch leaves the state untouched; the cache survives
 * clearAllData (a logout); the rows keep their translations so the language
 * overlay works from the persisted copy; sizes of a realistic entry; and it
 * persists under its OWN key, leaving the root blob as it was.
 *
 * Plain script run by `tsx` (package.json `test:offlinelists`). Exits non-zero
 * on the first failed check.
 */
import assert from 'node:assert/strict';
import { configureStore } from '@reduxjs/toolkit';
import { persistStore } from 'redux-persist';
import {
  getCachedCourses,
  getCachedLevel,
  getCachedSubjects,
  getCachedUnits,
  ListCacheActions,
  listCacheSlice,
  MAX_CACHED_COURSE_LISTS,
  MAX_CACHED_LEVEL_BYTES,
  MAX_CACHED_LEVELS,
  MAX_CACHED_UNIT_LISTS,
  MAX_OTHER_USERS,
} from '../slices/ListCacheSlice';
import { persistWhitelist } from '../persistWhitelist';
import { LIST_CACHE_PERSIST_KEY } from '../listCachePersist';
import { buildRootReducer } from '../rootPersist';
import { clearAllData } from '../CommonAction';
import { lessonCacheSlice, LessonCacheActions } from '../slices/LessonCacheSlice';
import { overlayCourse, overlayLesson, overlaySubject, overlayUnit } from '../../transforms/Content';
import { courseRow, KM, lessonRow, subjectRow, unitRow, withKm } from '../../transforms/__tests__/contentFixtures';
import { utf8Bytes } from '../slices/QuizCacheSlice';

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

const reduce = (state: any, action: any) => listCacheSlice.reducer(state, action);
const root = (s: any): any => ({ listCache: s });
const subjects = (n = 1) => Array.from({ length: n }, (_, i) => ({ ...subjectRow(), curriculumid: `c${i}` }));
const courses = (n = 1) => Array.from({ length: n }, (_, i) => ({ ...courseRow(), gradeid: `g${i}` }));
const units = (n = 1) => Array.from({ length: n }, (_, i) => ({ ...unitRow(), levelid: `lv${i}` }));
const levelPayload = (n = 2) => ({
  lesson: Array.from({ length: n }, (_, i) => ({ ...lessonRow(), lessonid: `ls${i}`, lessonorder: i })),
  level: unitRow(),
  level_has_quiz: false,
});
const cs = (s: any, owner: string, rows = subjects()) => reduce(s, ListCacheActions.cacheSubjects({ ownerId: owner, rows: rows as any }));
const cc = (s: any, owner: string, curriculumId: string, rows = courses()) =>
  reduce(s, ListCacheActions.cacheCourses({ ownerId: owner, curriculumId, rows: rows as any }));
const cu = (s: any, owner: string, courseId: string, rows = units()) =>
  reduce(s, ListCacheActions.cacheUnits({ ownerId: owner, courseId, rows: rows as any }));
const cl = (s: any, owner: string, unitId: string, level: any = levelPayload()) =>
  reduce(s, ListCacheActions.cacheLevel({ ownerId: owner, unitId, level }));

check('each list reads back for the learner and the parent it was cached for', () => {
  let s = cs(undefined, 'A', subjects(2));
  s = cc(s, 'A', 'cur1', courses(3));
  s = cu(s, 'A', 'g1', units(4));
  s = cl(s, 'A', 'lv1', levelPayload(5));
  assert.equal(getCachedSubjects('A')(root(s))?.length, 2);
  assert.equal(getCachedCourses('A', 'cur1')(root(s))?.length, 3);
  assert.equal(getCachedUnits('A', 'g1')(root(s))?.length, 4);
  assert.equal(getCachedLevel('A', 'lv1')(root(s))?.lesson.length, 5);
  assert.equal(getCachedCourses('A', 'other')(root(s)), undefined, 'another parent reads nothing');
  assert.equal(getCachedUnits('A', undefined)(root(s)), undefined);
  assert.equal(getCachedSubjects(null)(root(s)), undefined);
  assert.equal(getCachedSubjects('A')({} as any), undefined, 'state saved before the cache existed reads as nothing');
});

check('a second learner never reads the first learner\'s lists', () => {
  let s = cs(undefined, 'A', subjects(2));
  s = cc(s, 'A', 'cur1', courses(2));
  s = cu(s, 'A', 'g1', units(2));
  s = cl(s, 'A', 'lv1', levelPayload(2));
  assert.equal(getCachedSubjects('B')(root(s)), undefined);
  assert.equal(getCachedCourses('B', 'cur1')(root(s)), undefined);
  assert.equal(getCachedUnits('B', 'g1')(root(s)), undefined);
  assert.equal(getCachedLevel('B', 'lv1')(root(s)), undefined);
  // And B's own write does not touch A's.
  s = cs(s, 'B', subjects(1));
  s = cl(s, 'B', 'lv1', levelPayload(1));
  assert.equal(getCachedSubjects('A')(root(s))?.length, 2);
  assert.equal(getCachedLevel('A', 'lv1')(root(s))?.lesson.length, 2);
  assert.equal(getCachedLevel('B', 'lv1')(root(s))?.lesson.length, 1);
});

check('the current learner plus MAX_OTHER_USERS others are kept, the least recently used go first', () => {
  let s: any;
  for (let i = 0; i <= MAX_OTHER_USERS + 1; i += 1) s = cs(s, `u${i}`);
  const newest = MAX_OTHER_USERS + 1;
  assert.equal(Object.keys(s.byUser).length, 1 + MAX_OTHER_USERS);
  assert.equal(getCachedSubjects('u0')(root(s)), undefined, 'the oldest learner is gone');
  assert.ok(getCachedSubjects('u1')(root(s)), 'the next stays');
  assert.ok(getCachedSubjects(`u${newest}`)(root(s)), 'the newest stays');
  assert.deepEqual(s.recentOwnerIds, ['u4', 'u3', 'u2', 'u1']);
  // A learner who comes back is the most recent again and saves their entry.
  s = cs(s, 'u1', subjects(3));
  s = cs(s, 'u5');
  assert.equal(getCachedSubjects('u1')(root(s))?.length, 3, 'u1 survives, with the new rows');
  assert.equal(getCachedSubjects('u2')(root(s)), undefined, 'u2, the least recent, went instead');
  assert.ok(getCachedSubjects('u3')(root(s)));
});

const maps: Array<[string, number, (s: any, id: string) => any, (s: any, id: string) => unknown]> = [
  ['grades of a curriculum', MAX_CACHED_COURSE_LISTS, (s, id) => cc(s, 'A', id), (s, id) => getCachedCourses('A', id)(root(s))],
  ['modules of a grade', MAX_CACHED_UNIT_LISTS, (s, id) => cu(s, 'A', id), (s, id) => getCachedUnits('A', id)(root(s))],
  ['lessons of a module', MAX_CACHED_LEVELS, (s, id) => cl(s, 'A', id), (s, id) => getCachedLevel('A', id)(root(s))],
];
for (const [label, cap, write, read] of maps) {
  check(`${label}: the cap evicts the least-recently-written parent, and only that one`, () => {
    let s: any;
    for (let i = 0; i < cap + 1; i += 1) s = write(s, `p${i}`);
    assert.equal(read(s, 'p0'), undefined, 'the oldest is gone');
    assert.ok(read(s, 'p1'), 'the next oldest stays');
    assert.ok(read(s, `p${cap}`), 'the newest stays');
    // Touching an old one saves it from the next eviction.
    s = write(s, 'p1'); // unchanged rows: moves it to the back
    s = write(s, 'extra');
    assert.ok(read(s, 'p1'), 'p1 survives');
    assert.equal(read(s, 'p2'), undefined, 'p2 went instead');
  });
}

check('the three maps are capped independently of each other', () => {
  let s: any;
  for (let i = 0; i < MAX_CACHED_LEVELS + 5; i += 1) s = cl(s, 'A', `lv${i}`);
  s = cc(s, 'A', 'cur1');
  s = cu(s, 'A', 'g1');
  assert.ok(getCachedCourses('A', 'cur1')(root(s)), 'a flood of modules does not push out a grade list');
  assert.ok(getCachedUnits('A', 'g1')(root(s)));
});

check('an unchanged refetch leaves the state untouched; a changed one does not', () => {
  let s1 = cs(undefined, 'A', subjects(2));
  s1 = cc(s1, 'A', 'cur1', courses(2));
  s1 = cu(s1, 'A', 'g1', units(2));
  s1 = cl(s1, 'A', 'lv1', levelPayload(2));
  const same = (s: any) => {
    let t = cs(s, 'A', JSON.parse(JSON.stringify(subjects(2))));
    t = cc(t, 'A', 'cur1', JSON.parse(JSON.stringify(courses(2))));
    t = cu(t, 'A', 'g1', JSON.parse(JSON.stringify(units(2))));
    return cl(t, 'A', 'lv1', JSON.parse(JSON.stringify(levelPayload(2))));
  };
  assert.equal(same(s1), s1, 'the very same state object, so nothing is written');
  assert.notEqual(cl(s1, 'A', 'lv1', levelPayload(3)), s1);
  assert.notEqual(cs(s1, 'A', subjects(1)), s1);
});

check('an empty answer from the server is stored as the answer (the learner has none), not as no copy', () => {
  const s = cc(cs(undefined, 'A', []), 'A', 'cur1', []);
  assert.deepEqual(getCachedSubjects('A')(root(s)), []);
  assert.deepEqual(getCachedCourses('A', 'cur1')(root(s)), []);
});

check('a missing owner, parent or non-list payload is never stored', () => {
  let s = cs(undefined, 'A');
  const before = s;
  s = cs(s, '');
  s = cc(s, '', 'cur1');
  s = cc(s, 'A', '');
  s = cu(s, 'A', '');
  s = cl(s, 'A', 'lv1', { lesson: undefined } as any);
  s = cl(s, 'A', 'lv1', null);
  s = reduce(s, ListCacheActions.cacheCourses({ ownerId: 'A', curriculumId: 'c', rows: undefined as any }));
  assert.equal(s, before);
});

check('forgetting a list drops that one entry, its place in the order and its size; nothing else', () => {
  let s = cc(undefined, 'B', 'cur1', courses(3));
  s = cc(s, 'A', 'cur1', courses(2));
  s = cc(s, 'A', 'cur2', courses(1));
  s = cu(s, 'B', 'g1', units(1));
  s = cl(s, 'B', 'lv1', levelPayload(1));
  s = cu(s, 'A', 'g1', units(2));
  s = cl(s, 'A', 'lv1', levelPayload(2));
  s = cl(s, 'A', 'lv2', levelPayload(1));
  s = reduce(s, ListCacheActions.forgetCourses({ ownerId: 'A', curriculumId: 'cur1' }));
  s = reduce(s, ListCacheActions.forgetUnits({ ownerId: 'A', courseId: 'g1' }));
  s = reduce(s, ListCacheActions.forgetLevel({ ownerId: 'A', unitId: 'lv1' }));
  assert.equal(getCachedCourses('A', 'cur1')(root(s)), undefined);
  assert.equal(getCachedUnits('A', 'g1')(root(s)), undefined);
  assert.equal(getCachedLevel('A', 'lv1')(root(s)), undefined);
  assert.ok(getCachedCourses('A', 'cur2')(root(s)), 'a sibling stays');
  assert.ok(getCachedLevel('A', 'lv2')(root(s)), 'a sibling module stays');
  assert.equal(getCachedCourses('B', 'cur1')(root(s))?.length, 3, 'another learner\'s copy stays');
  assert.ok(getCachedUnits('B', 'g1')(root(s)) && getCachedLevel('B', 'lv1')(root(s)), 'and their modules and lessons');
  assert.deepEqual(s.byUser.A.order.courses, ['cur2']);
  assert.deepEqual(s.byUser.A.order.levels, ['lv2']);
  assert.deepEqual(Object.keys(s.byUser.A.levelSizes ?? {}), ['lv2'], 'its size is forgotten too');
  // Forgetting what is not there changes nothing.
  const same = reduce(s, ListCacheActions.forgetLevel({ ownerId: 'A', unitId: 'nope' }));
  assert.equal(same, s);
  assert.equal(reduce(s, ListCacheActions.forgetCourses({ ownerId: 'Z', curriculumId: 'cur1' })), s);
});

check('the cache survives a logout (clearAllData), as the library does', () => {
  let s = cs(undefined, 'A', subjects(2));
  s = cl(s, 'A', 'lv1');
  const after = reduce(s, clearAllData());
  assert.equal(after, s, 'not touched by the action');
  assert.ok(getCachedSubjects('A')(root(after)));
  assert.ok(getCachedLevel('A', 'lv1')(root(after)));
});

check('the persisted copy round-trips through JSON, and the language overlay works from it', () => {
  let s = cs(undefined, 'A', subjects(1));
  s = cc(s, 'A', 'cur1', courses(1));
  s = cu(s, 'A', 'g1', units(1));
  s = cl(s, 'A', 'lv1', levelPayload(1));
  const back = JSON.parse(JSON.stringify(s));
  assert.deepEqual(back, s);
  const st = root(back);
  assert.equal(overlaySubject(getCachedSubjects('A')(st)![0], 'km').curriculumname, KM(1));
  assert.equal(overlaySubject(getCachedSubjects('A')(st)![0], 'en').curriculumname, 'Business basics');
  assert.equal(overlayCourse(getCachedCourses('A', 'cur1')(st)![0], 'km').gradename, KM(3));
  assert.equal(overlayUnit(getCachedUnits('A', 'g1')(st)![0], 'km').levelname, KM(4));
  assert.equal(overlayLesson(getCachedLevel('A', 'lv1')(st)!.lesson[0], 'km').lessonname, KM(9));
  assert.equal(overlayLesson(getCachedLevel('A', 'lv1')(st)!.lesson[0], 'en').lessonname, 'Counting');
});

check('the cache is in the root reducer, and NOT in the root persist whitelist', () => {
  assert.equal(listCacheSlice.name, 'listCache');
  assert.ok(!persistWhitelist.includes(listCacheSlice.name), 'not in the root blob');
  const { combinedReducers } = require('../CombinedReducers');
  const state = combinedReducers(undefined, { type: '@@init' });
  assert.deepEqual(state.listCache, { byUser: {}, recentOwnerIds: [] });
  assert.notEqual(LIST_CACHE_PERSIST_KEY, 'root');
  assert.notEqual(LIST_CACHE_PERSIST_KEY, 'quizCache');
});

// ---- sizes -----------------------------------------------------------------

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const khmerRun = (n: number, from: number) => String.fromCodePoint(...Array.from({ length: n }, (_, i) => from + (i % 60)));
// A lesson row as the module endpoint sends it: names, descriptions, its learnings,
// practices and quizzes, each with a Khmer translation, and the learner's progress.
const realisticLesson = (m: number, i: number) => {
  const part = (kind: string, k: number) =>
    withKm(
      {
        [`lesson${kind}id`]: uuid(m * 1000 + i * 10 + k),
        lessonid: uuid(m * 1000 + i),
        [`lesson${kind}name`]: `A ${kind} step about topic ${i}, named like a title`,
        [`lesson${kind}description`]: `A one-sentence description of this ${kind} step in lesson ${i}.`,
        [`lesson${kind}order`]: k,
        lessonlearningtype: 'video',
      },
      { [`lesson${kind}name`]: khmerRun(30, 0x1780 + k), [`lesson${kind}description`]: khmerRun(50, 0x1790 + k) },
    );
  return withKm(
    {
      lessonid: uuid(m * 1000 + i),
      levelid: uuid(m),
      lessonname: `Lesson ${i} of module ${m}, named like a title`,
      lessondescription: `What lesson ${i} of module ${m} teaches, in a sentence or two of plain words.`,
      lessonorder: i,
      progress: 40,
      completed: false,
      lessonlearnings: [part('learning', 1), part('learning', 2)],
      lessonpractices: [part('practice', 3)],
      lessonquizzes: [part('quiz', 4)],
    },
    { lessonname: khmerRun(30, 0x17a0), lessondescription: khmerRun(60, 0x17b0) },
  );
};
const realisticLevel = (m: number, lessonsInModule: number) => ({
  lesson: Array.from({ length: lessonsInModule }, (_, i) => realisticLesson(m, i)),
  level: withKm({ levelid: uuid(m), levelname: `Module ${m}`, leveldescription: `About module ${m}`, levelorder: m }, { levelname: khmerRun(20, 0x17c0), leveldescription: khmerRun(40, 0x17d0) }),
  level_has_quiz: true,
});

check('sizes: a typical module entry, and the worst case for one learner and for the device', () => {
  const bytes = (x: unknown) => utf8Bytes(JSON.stringify(x));
  const oneLevel = bytes(realisticLevel(1, 8));
  const tenLessonLevel = bytes(realisticLevel(1, 10));
  const sub = bytes(subjects(1)[0]);
  const course = bytes(courses(1)[0]);
  const unit = bytes(units(1)[0]);
  // One learner, every map full: 10 curricula's grades (6 grades each), 20 grades' modules (8 each),
  // 30 modules of 10 lessons, and a long list of curricula.
  let s: any = cs(undefined, 'A', Array.from({ length: 20 }, (_, i) => ({ ...subjectRow(), curriculumid: `c${i}` })) as any);
  for (let i = 0; i < MAX_CACHED_COURSE_LISTS; i += 1) s = cc(s, 'A', `cur${i}`, Array.from({ length: 6 }, (_, k) => ({ ...courseRow(), gradeid: `g${i}-${k}` })) as any);
  for (let i = 0; i < MAX_CACHED_UNIT_LISTS; i += 1) s = cu(s, 'A', `g${i}`, Array.from({ length: 8 }, (_, k) => ({ ...unitRow(), levelid: `lv${i}-${k}` })) as any);
  for (let i = 0; i < MAX_CACHED_LEVELS; i += 1) s = cl(s, 'A', `lv${i}`, realisticLevel(i, 10));
  const oneLearner = bytes(s.byUser.A);
  const device = oneLearner * (1 + MAX_OTHER_USERS);
  console.log(
    `list cache sizes (UTF-8 bytes): subject row ${sub}, grade row ${course}, module row ${unit}; ` +
      `a module of 8 lessons ${oneLevel}, of 10 lessons ${tenLessonLevel}; ` +
      `one learner with every map full ${oneLearner}; the device (${1 + MAX_OTHER_USERS} learners) ${device}`,
  );
  assert.ok(oneLevel > 4000, `a realistic module is a few KB at least (was ${oneLevel})`);
  const levelBytes = Object.values(s.byUser.A.levelSizes as Record<string, number>).reduce((a: number, b: number) => a + b, 0);
  assert.ok(levelBytes <= MAX_CACHED_LEVEL_BYTES, `the modules held ${levelBytes} bytes, budget ${MAX_CACHED_LEVEL_BYTES}`);
  assert.ok(s.byUser.A.order.levels.length < MAX_CACHED_LEVELS, 'the byte budget bit before the count cap');
  assert.ok(oneLearner < 400 * 1024, `one learner stays under 400 KB (was ${oneLearner})`);
  assert.ok(device < 2 * 1024 * 1024, `the whole cache stays under 2 MB (was ${device})`);
  // It is bulky enough to need its own key (the root blob is for the session and the queue).
  assert.ok(oneLearner > 200 * 1024, `past 200 KB at the cap, so it has its own persist key (was ${oneLearner})`);
});

check('modules are held to a byte budget per learner, least-recently-written first; one bigger than the budget is not kept', () => {
  const size = (x: unknown) => utf8Bytes(JSON.stringify(x));
  const one = size(realisticLevel(1, 10));
  const fit = Math.floor(MAX_CACHED_LEVEL_BYTES / one);
  assert.ok(fit >= 5 && fit < MAX_CACHED_LEVELS, `the budget holds ${fit} such modules`);
  let s: any;
  for (let i = 0; i < fit + 2; i += 1) s = cl(s, 'A', `m${i}`, realisticLevel(1, 10));
  const total = Object.values(s.byUser.A.levelSizes as Record<string, number>).reduce((a: number, b: number) => a + b, 0);
  assert.ok(total <= MAX_CACHED_LEVEL_BYTES);
  assert.equal(getCachedLevel('A', 'm0')(root(s)), undefined, 'the oldest went');
  assert.ok(getCachedLevel('A', `m${fit + 1}`)(root(s)), 'the newest stays');
  // The stored sizes are the real UTF-8 sizes of what is kept.
  const real = s.byUser.A.order.levels.reduce((sum: number, id: string) => sum + size(s.byUser.A.levels[id]), 0);
  assert.equal(real, total);
  // A budget is per learner: another learner's modules are not counted in it.
  s = cl(s, 'B', 'm0', realisticLevel(1, 10));
  assert.ok(getCachedLevel('B', 'm0')(root(s)));
  assert.ok(getCachedLevel('A', `m${fit + 1}`)(root(s)));
  // One bigger than the whole budget: not kept, and an older copy of it goes.
  s = cl(s, 'A', 'big', realisticLevel(1, 1));
  s = cl(s, 'A', 'big', realisticLevel(1, 120));
  assert.equal(getCachedLevel('A', 'big')(root(s)), undefined);
  assert.ok(getCachedLevel('A', `m${fit + 1}`)(root(s)), 'the others are not sacrificed for it');
  assert.ok(!s.byUser.A.order.levels.includes('big'));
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
  running = 'persistence round trip';
  {
    const storage = memoryStorage();
    const first = await bootstrap(storage);
    const d = (a: unknown) => (first.store as any).dispatch(a);
    d(LessonCacheActions.cacheLesson({ lessonid: 'ls1' } as any));
    d(ListCacheActions.cacheSubjects({ ownerId: 'A', rows: subjects(2) as any }));
    d(ListCacheActions.cacheLevel({ ownerId: 'A', unitId: 'lv1', level: levelPayload(3) as any }));
    await wait(50);
    await first.persistor.flush();
    const rootBlob = JSON.parse(storage.data['persist:root']);
    assert.ok(!('listCache' in rootBlob), 'the root blob does not hold the list cache');
    assert.ok('lessonCache' in rootBlob, 'the root blob still holds what it held');
    assert.ok(storage.data[`persist:${LIST_CACHE_PERSIST_KEY}`], 'the list cache is written under its own key');
    // Restart: it comes back, for the same learner only.
    const second = await bootstrap(memoryStorage({ ...storage.data }));
    const st = (second.store as any).getState();
    assert.equal(getCachedSubjects('A')(st)?.length, 2, 'the subjects are back after a restart');
    assert.equal(getCachedLevel('A', 'lv1')(st)?.lesson.length, 3, 'and the module');
    assert.equal(getCachedSubjects('B')(st), undefined, 'for the learner who saved them only');
    assert.ok(st.lessonCache.byId.ls1, 'and the root slices');
    passed += 1;
  }
  running = 'failed reads';
  for (const [label, failGet, seedList] of [
    ['the list cache key cannot be read', (k: string) => k === `persist:${LIST_CACHE_PERSIST_KEY}`, undefined],
    ['the list cache key holds unreadable data', () => false, '{not json'],
  ] as const) {
    const seedRoot = JSON.stringify({
      lessonCache: JSON.stringify({ byId: { ls1: { lessonid: 'ls1' } }, order: ['ls1'] }),
      pendingResult: JSON.stringify({ items: ['keep-me'] }),
      _persist: JSON.stringify({ version: 1, rehydrated: true }),
    });
    const seed: Record<string, string> = { 'persist:root': seedRoot };
    if (seedList) seed[`persist:${LIST_CACHE_PERSIST_KEY}`] = seedList;
    const storage = memoryStorage(seed, failGet);
    const { store, persistor } = await bootstrap(storage);
    await wait(50);
    await persistor.flush();
    const st = (store as any).getState();
    assert.ok(st.lessonCache.byId.ls1, `${label}: the root slices were restored`);
    assert.deepEqual(st.listCache.byUser, {}, `${label}: the cache starts empty`);
    const rootAfter = JSON.parse(storage.data['persist:root']);
    assert.ok(JSON.parse(rootAfter.lessonCache).byId.ls1, `${label}: the root key still holds the lesson cache`);
    assert.deepEqual(JSON.parse(rootAfter.pendingResult), { items: ['keep-me'] }, `${label}: and the queue slice`);
    passed += 1;
  }
}

persistChecks()
  .then(() => {
    console.log(`listCache: ${passed} checks passed`);
    process.exit(0);
  })
  .catch(e => {
    console.error('FAIL persistence', e);
    process.exit(1);
  });
