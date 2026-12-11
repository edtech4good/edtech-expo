/**
 * The four list hooks the learner drills through (curricula on Home, grades,
 * modules, the lessons of a module) and the lesson's activities, with no
 * connection or a failing one. Runs the REAL hooks over the REAL slices (the
 * live slices and the list cache), with the API and the connectivity signal
 * stood in for.
 *
 * For each list: online (the same request, the list and its saved copy
 * written); offline with a saved copy (shown, no message); offline without
 * one (the message at once, no request needed); a failed fetch with a copy
 * (the copy stays) and without one (the message, no unhandled rejection,
 * isFetching resets); the saved copy shows while the request is pending; no
 * message while a first fetch loads online; a refetch when the connection
 * comes back; another learner never sees the first learner's lists; the
 * language overlay follows a switch.
 *
 * Plain script run by `tsx` (package.json `test:offlinelists`). Exits non-zero
 * on the first failed check.
 */
import Module from 'node:module';
import assert from 'node:assert/strict';
import React from 'react';
import { combineReducers } from '@reduxjs/toolkit';

const h = React.createElement;

// ---- the real slices -------------------------------------------------------
// eslint-disable-next-line import/first
import { subjectSlice, SubjectActions, getSubjects } from '../../../redux/slices/SubjectSlice';
// eslint-disable-next-line import/first
import { courseSlice, CourseActions, getCourses } from '../../../redux/slices/CourseSlice';
// eslint-disable-next-line import/first
import { unitSlice, UnitActions, getUnits } from '../../../redux/slices/UnitSlice';
// eslint-disable-next-line import/first
import { levelSlice, LevelActions, getLevel } from '../../../redux/slices/LevelSlice';
// eslint-disable-next-line import/first
import { lessonSlice, LessonActions, getLesson } from '../../../redux/slices/LessonSlice';
// eslint-disable-next-line import/first
import { lessonCacheSlice, LessonCacheActions, getCachedLesson } from '../../../redux/slices/LessonCacheSlice';
// eslint-disable-next-line import/first
import { settingSlice } from '../../../redux/slices/SettingSlice';
// eslint-disable-next-line import/first
import {
  listCacheSlice,
  ListCacheActions,
  getCachedSubjects,
  getCachedCourses,
  getCachedUnits,
  getCachedLevel,
} from '../../../redux/slices/ListCacheSlice';
// eslint-disable-next-line import/first
import { clearAllData } from '../../../redux/CommonAction';
// eslint-disable-next-line import/first
import { courseRow, KM, lessonRow, subjectRow, unitRow } from '../../../transforms/__tests__/contentFixtures';

const rootReducer = combineReducers({
  subject: subjectSlice.reducer,
  course: courseSlice.reducer,
  unit: unitSlice.reducer,
  level: levelSlice.reducer,
  lesson: lessonSlice.reducer,
  lessonCache: lessonCacheSlice.reducer,
  listCache: listCacheSlice.reducer,
  setting: settingSlice.reducer,
  authentication: (s: any = { profile: { schooluserid: 'A' } }) => s,
});

const world = {
  offline: false,
  calls: [] as string[],
  /** What the API does next, per call: rows, or a failure to throw / return. */
  answer: null as null | ((name: string, arg: string) => unknown),
  /** A request that hangs until the test answers it. */
  hold: false,
  pending: [] as Array<{ resolve: (v: unknown) => void; reject: (e: unknown) => void }>,
  state: rootReducer(undefined, { type: '@@init' }) as any,
};
const dispatch = (action: any) => {
  world.state = rootReducer(world.state, action);
  return action;
};
const reset = (owner = 'A', language = 'en') => {
  world.offline = false;
  world.calls = [];
  world.answer = null;
  world.hold = false;
  world.pending = [];
  world.state = rootReducer(undefined, { type: '@@init' });
  world.state = {
    ...world.state,
    authentication: { profile: { schooluserid: owner } },
    setting: { ...world.state.setting, language },
  };
};

const failure = (problem: string, status?: number) => {
  const e: any = new Error(problem);
  e.problem = problem;
  e.status = status;
  return e;
};
const call = (name: string) => async (arg: string) => {
  world.calls.push(`${name}:${arg}`);
  if (world.hold) {
    return new Promise((resolve, reject) => world.pending.push({ resolve, reject }));
  }
  const out = world.answer ? world.answer(name, arg) : undefined;
  if (out instanceof Error) throw out;
  return out;
};
const api = {
  fetchSubjects: call('subjects'),
  fetchCourses: call('courses'),
  fetchUnits: call('units'),
  fetchLevels: call('levels'),
  fetchChapters: call('lesson'),
};

const extra: Record<string, unknown> = {
  '../api/ApiContext': { __esModule: true, useApi: () => api },
  './useConnectivity': { __esModule: true, default: () => ({ isOffline: world.offline }) },
  '@/redux': {
    __esModule: true,
    useAppSelector: (select: (s: unknown) => unknown) => select(world.state),
    useAppDispatch: () => dispatch,
  },
  '@/redux/slices': {
    __esModule: true,
    getProfile: (s: any) => s.authentication.profile,
    getSelectedLanguage: (s: any) => s.setting.language,
    getSubjects,
    getCourses,
    getUnits,
    getLevel,
    getLesson,
    getCachedLesson,
    getCachedSubjects,
    getCachedCourses,
    getCachedUnits,
    getCachedLevel,
    SubjectActions,
    CourseActions,
    UnitActions,
    LevelActions,
    LessonActions,
    LessonCacheActions,
    ListCacheActions,
    SelectionActions: new Proxy({}, { get: () => (p: unknown) => ({ type: 'selection', payload: p }) }),
  },
};
const anyModule = Module as any;
const load = anyModule._load;
anyModule._load = function (request: string, ...rest: unknown[]) {
  if (request in extra) return extra[request];
  return load.call(this, request, ...rest);
};

// eslint-disable-next-line import/first
import TestRenderer, { act } from 'react-test-renderer';

const useSubject = require('../useSubject').default;
const useCourse = require('../useCourse').default;
const useUnit = require('../useUnit').default;
const useLevel = require('../useLevel').default;
const useLesson = require('../useLesson').default;

let running = '(none yet)';
setTimeout(() => {
  console.error(`TIMEOUT: a check never settled: ${running}`);
  process.exit(1);
}, 60000);
process.on('unhandledRejection', e => {
  console.error('UNHANDLED REJECTION', e);
  process.exit(1);
});

let passed = 0;
async function check(name: string, fn: () => Promise<void>) {
  running = name;
  try {
    await fn();
    passed += 1;
    console.log(`ok  ${name}`);
  } catch (e) {
    console.error(`FAIL ${name}`);
    throw e;
  }
}

function mount(hook: (arg: any) => any, arg?: string) {
  const box: { current: any } = { current: null };
  const Probe = () => {
    box.current = hook(arg);
    return null;
  };
  let r!: TestRenderer.ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(h(Probe));
  });
  return { box, rerender: () => act(() => r.update(h(Probe))), unmount: () => act(() => r.unmount()) };
}
const settle = async () => {
  await act(async () => {
    await new Promise(r => setTimeout(r, 0));
  });
};

// ---- one description per list ----------------------------------------------

const subjects = (n: number, tag = '') =>
  Array.from({ length: n }, (_, i) => ({ ...subjectRow(), curriculumid: `c${tag}${i}`, curriculumname: `Curriculum ${tag}${i}` }));
const courses = (n: number, tag = '') =>
  Array.from({ length: n }, (_, i) => ({ ...courseRow(), gradeid: `g${tag}${i}`, gradename: `Grade ${tag}${i}` }));
const units = (n: number, tag = '') =>
  Array.from({ length: n }, (_, i) => ({ ...unitRow(), levelid: `lv${tag}${i}`, levelname: `Module ${tag}${i}`, levelorder: i }));
const levelPayload = (n: number, tag = '') => ({
  lesson: Array.from({ length: n }, (_, i) => ({ ...lessonRow(), lessonid: `ls${tag}${i}`, lessonorder: i })),
  level: unitRow(),
  level_has_quiz: false,
});

interface Kind {
  label: string;
  hook: (arg: any) => any;
  arg: string | undefined;
  call: string;
  rows: (n: number, tag?: string) => any;
  /** The rows the hook holds for the screen. */
  shown: (hook: any) => number;
  /** The saved copy for this owner. */
  saved: (owner: string) => any;
  seed: (owner: string, rows: any) => void;
  seedLive: (rows: any) => void;
  /** How many rows the live slice holds right now. */
  live: () => number;
  /** The server answers 404 when the learner no longer has it (grades, modules, lessons; not the curricula list). */
  gone: boolean;
  /** The answer the API gives for rows. */
  answerWith: (rows: any) => unknown;
}
const wrap = (data: unknown) => ({ ok: true, data: { data } });
const KINDS: Kind[] = [
  {
    label: 'curricula (Home)',
    hook: useSubject,
    arg: undefined,
    call: 'subjects',
    rows: subjects,
    shown: x => x.subjects.length,
    saved: o => getCachedSubjects(o)(world.state),
    seed: (o, rows) => dispatch(ListCacheActions.cacheSubjects({ ownerId: o, rows })),
    seedLive: rows => dispatch(SubjectActions.updateSubject(rows)),
    live: () => world.state.subject.subjects.length,
    gone: false,
    answerWith: wrap,
  },
  {
    label: 'grades',
    hook: useCourse,
    arg: 'cur1',
    call: 'courses',
    rows: courses,
    shown: x => x.courses.length,
    saved: o => getCachedCourses(o, 'cur1')(world.state),
    seed: (o, rows) => dispatch(ListCacheActions.cacheCourses({ ownerId: o, curriculumId: 'cur1', rows })),
    seedLive: rows => dispatch(CourseActions.updateCourse(rows)),
    live: () => world.state.course.courses.length,
    gone: true,
    answerWith: wrap,
  },
  {
    label: 'modules',
    hook: useUnit,
    arg: 'g1',
    call: 'units',
    rows: units,
    shown: x => x.units.length,
    saved: o => getCachedUnits(o, 'g1')(world.state),
    seed: (o, rows) => dispatch(ListCacheActions.cacheUnits({ ownerId: o, courseId: 'g1', rows })),
    seedLive: rows => dispatch(UnitActions.updateUnit(rows)),
    live: () => world.state.unit.units.length,
    gone: true,
    answerWith: wrap,
  },
  {
    label: 'lessons of a module',
    hook: useLevel,
    arg: 'lv1',
    call: 'levels',
    rows: levelPayload,
    shown: x => x.lessons.length,
    saved: o => getCachedLevel(o, 'lv1')(world.state)?.lesson,
    seed: (o, rows) => dispatch(ListCacheActions.cacheLevel({ ownerId: o, unitId: 'lv1', level: rows })),
    live: () => world.state.level.lessons.length,
    gone: true,
    seedLive: rows => {
      dispatch(LevelActions.updateLevel(rows));
      dispatch(LevelActions.lessonsLoaded('lv1'));
    },
    answerWith: wrap,
  },
];
// The level answer is the whole payload; the others are lists. `rows(n)` is the payload for the
// level, so what the hook "shows" and what the cache "holds" are counted the same way.

async function fetchOnce(m: ReturnType<typeof mount>) {
  await act(async () => {
    await m.box.current.fetch();
  });
}

async function main() {
  for (const k of KINDS) {
    const n = (x: any) => (k.label === 'lessons of a module' ? x.lesson.length : x.length);

    await check(`${k.label}: online, the request is made once, the list shows and is saved`, async () => {
      reset();
      world.answer = () => k.answerWith(k.rows(3));
      const m = mount(k.hook, k.arg);
      await fetchOnce(m);
      assert.deepEqual(world.calls, [`${k.call}:${k.arg}`]);
      assert.equal(k.shown(m.box.current), 3);
      assert.equal(n(k.rows(3)), 3);
      assert.equal(k.saved('A')?.length, 3, 'saved for this learner');
      assert.equal(k.saved('B'), undefined, 'and for nobody else');
      assert.equal(m.box.current.unavailable, null);
      assert.equal(m.box.current.isFetching, false);
      m.unmount();
    });

    await check(`${k.label}: offline with a saved copy shows it, with no message`, async () => {
      reset();
      world.offline = true;
      k.seed('A', k.rows(2));
      world.answer = () => failure('NETWORK_ERROR');
      const m = mount(k.hook, k.arg);
      await fetchOnce(m);
      assert.equal(k.shown(m.box.current), 2);
      assert.equal(m.box.current.unavailable, null);
      assert.equal(m.box.current.isFetching, false);
      m.unmount();
    });

    await check(`${k.label}: offline with nothing saved says it needs a connection, at once`, async () => {
      reset();
      world.offline = true;
      world.hold = true; // the request would take its whole timeout: the message must not wait for it
      const m = mount(k.hook, k.arg);
      assert.equal(m.box.current.unavailable, 'needsConnection', 'before any request settles');
      act(() => {
        void m.box.current.fetch();
      });
      assert.equal(m.box.current.unavailable, 'needsConnection');
      assert.equal(k.shown(m.box.current), 0);
      m.unmount();
    });

    await check(`${k.label}: a failed fetch with a saved copy keeps the copy (every kind of failure)`, async () => {
      for (const err of [failure('NETWORK_ERROR'), failure('TIMEOUT_ERROR'), failure('SERVER_ERROR', 500), failure('CLIENT_ERROR', 403)]) {
        reset();
        k.seed('A', k.rows(2));
        world.answer = () => err;
        const m = mount(k.hook, k.arg);
        await fetchOnce(m);
        assert.equal(k.shown(m.box.current), 2, `kept after ${err.message}`);
        assert.equal(m.box.current.unavailable, null);
        assert.equal(m.box.current.isFetching, false);
        m.unmount();
      }
    });

    await check(`${k.label}: a failed fetch with nothing saved: the right message, no unhandled rejection, isFetching resets`, async () => {
      const cases: Array<[string, unknown, string]> = [
        ['timeout', failure('TIMEOUT_ERROR'), 'needsConnection'],
        ['no connection', failure('NETWORK_ERROR'), 'needsConnection'],
        ['server error', failure('SERVER_ERROR', 500), 'unavailable'],
        ['not found', failure('CLIENT_ERROR', 404), 'unavailable'],
        ['a non-ok answer that was not thrown', { ok: false, problem: 'SERVER_ERROR', data: undefined }, 'unavailable'],
        ['an answer with no list', { ok: true, data: {} }, 'unavailable'],
        ['a non-ok answer that still carries a body', { ok: false, problem: 'SERVER_ERROR', data: { data: k.rows(2) } }, 'unavailable'],
      ];
      for (const [label, err, reason] of cases) {
        reset();
        world.answer = () => err;
        const m = mount(k.hook, k.arg);
        await fetchOnce(m);
        assert.equal(k.shown(m.box.current), 0, label);
        assert.equal(m.box.current.unavailable, reason, label);
        assert.equal(m.box.current.isFetching, false, `${label}: isFetching reset`);
        m.unmount();
      }
    });

    await check(`${k.label}: while the first fetch loads online there is no message; the saved copy shows while it loads`, async () => {
      reset();
      world.hold = true;
      const empty = mount(k.hook, k.arg);
      act(() => {
        void empty.box.current.fetch();
      });
      assert.equal(empty.box.current.isFetching, true);
      assert.equal(empty.box.current.unavailable, null, 'still loading: nothing to say yet');
      empty.unmount();

      reset();
      world.hold = true;
      k.seed('A', k.rows(2));
      const m = mount(k.hook, k.arg);
      act(() => {
        void m.box.current.fetch();
      });
      assert.equal(m.box.current.isFetching, true);
      assert.equal(k.shown(m.box.current), 2, 'the saved copy is on screen while the request is pending');
      // The answer lands: it replaces the list and the saved copy.
      await act(async () => {
        world.pending[0].resolve(k.answerWith(k.rows(4)));
        await new Promise(r => setTimeout(r, 0));
      });
      assert.equal(k.shown(m.box.current), 4);
      assert.equal(k.saved('A')?.length, 4);
      assert.equal(m.box.current.isFetching, false);
      m.unmount();
    });

    await check(`${k.label}: a retry takes the message away while it loads, and a good answer keeps it away`, async () => {
      reset();
      world.answer = () => failure('TIMEOUT_ERROR');
      const m = mount(k.hook, k.arg);
      await fetchOnce(m);
      assert.equal(m.box.current.unavailable, 'needsConnection');
      world.answer = null;
      world.hold = true;
      act(() => {
        void m.box.current.fetch();
      });
      assert.equal(m.box.current.unavailable, null, 'loading again: no stale message');
      await act(async () => {
        world.pending[0].resolve(k.answerWith(k.rows(2)));
        await new Promise(r => setTimeout(r, 0));
      });
      assert.equal(k.shown(m.box.current), 2);
      assert.equal(m.box.current.unavailable, null);
      m.unmount();
    });

    await check(`${k.label}: a saved empty list shown offline is the normal empty state, not "needs a connection"`, async () => {
      reset();
      world.offline = true;
      k.seed('A', k.rows(0));
      world.answer = () => failure('NETWORK_ERROR');
      const m = mount(k.hook, k.arg);
      assert.equal(m.box.current.unavailable, null, 'before the request settles');
      await fetchOnce(m);
      assert.equal(k.shown(m.box.current), 0);
      assert.equal(m.box.current.unavailable, null, 'a saved [] counts as saved');
      m.unmount();
      // Nothing saved at all is still the message.
      reset();
      world.offline = true;
      world.answer = () => failure('NETWORK_ERROR');
      const none = mount(k.hook, k.arg);
      await fetchOnce(none);
      assert.equal(none.box.current.unavailable, 'needsConnection');
      none.unmount();
    });

    if (k.gone) {
      await check(`${k.label}: a 404 drops that saved copy, empties the list and says it cannot be opened (other failures keep the copy)`, async () => {
        for (const shape of ['thrown', 'returned'] as const) {
          reset();
          k.seed('A', k.rows(2));
          k.seed('B', k.rows(1, 'b'));
          world.answer = () => {
            const e = failure('CLIENT_ERROR', 404);
            return shape === 'thrown' ? e : { ok: false, problem: 'CLIENT_ERROR', status: 404, data: undefined };
          };
          const m = mount(k.hook, k.arg);
          await fetchOnce(m);
          assert.equal(k.shown(m.box.current), 0, `${shape}: the list is emptied`);
          assert.equal(k.live(), 0, `${shape}: and the live slice`);
          assert.equal(k.saved('A'), undefined, `${shape}: the saved copy is dropped`);
          assert.ok(k.saved('B'), `${shape}: another learner's copy is not`);
          assert.equal(m.box.current.unavailable, 'unavailable', `${shape}: the message`);
          assert.equal(m.box.current.isFetching, false);
          m.unmount();
        }
      });
    }

    await check(`${k.label}: a late answer for a learner who signed out reaches neither the next learner's screen nor their saved copy`, async () => {
      for (const variant of ['screen left', 'same screen, learner switched'] as const) {
        reset('A');
        world.hold = true;
        const a = mount(k.hook, k.arg);
        act(() => {
          void a.box.current.fetch();
        });
        assert.equal(world.pending.length, 1);
        // A signs out: the slices are cleared, the screen goes (or stays), B signs in offline.
        dispatch(clearAllData());
        if (variant === 'screen left') a.unmount();
        world.state = { ...world.state, authentication: { profile: { schooluserid: 'B' } } };
        world.offline = true;
        world.hold = false;
        world.answer = () => failure('NETWORK_ERROR');
        const b = variant === 'screen left' ? mount(k.hook, k.arg) : a;
        if (variant !== 'screen left') a.rerender();
        if (variant !== 'screen left') {
          // The same screen, now B's: A's answer lands BEFORE B's own fetch, so nothing
          // but the same-learner check stands between A's rows and B's screen.
          await act(async () => {
            world.pending[0].resolve(k.answerWith(k.rows(3, 'a')));
            await new Promise(r => setTimeout(r, 0));
          });
          b.rerender();
          assert.equal(k.live(), 0, `${variant}: A's early late answer does not fill the live list`);
          assert.equal(k.shown(b.box.current), 0, `${variant}: nor B's screen`);
          assert.equal(k.saved('B'), undefined, `${variant}: nor B's saved copy`);
        }
        await fetchOnce(b);
        assert.equal(k.shown(b.box.current), 0, `${variant}: B starts with nothing`);
        // A's answer arrives late (for the same-screen variant it already did).
        if (variant === 'screen left') {
          await act(async () => {
            world.pending[0].resolve(k.answerWith(k.rows(3, 'a')));
            await new Promise(r => setTimeout(r, 0));
          });
        }
        b.rerender();
        assert.equal(k.live(), 0, `${variant}: the live list is not filled with A's rows`);
        assert.equal(k.shown(b.box.current), 0, `${variant}: B's screen shows none`);
        assert.equal(b.box.current.unavailable, 'needsConnection', `${variant}: B still sees the message`);
        assert.equal(k.saved('B'), undefined, `${variant}: B's saved copy is not written`);
        assert.equal(k.saved('A')?.length, 3, `${variant}: A's own copy is kept for A`);
        b.unmount();
      }
    });

    await check(`${k.label}: a logout (clearAllData) empties the live list`, async () => {
      reset();
      k.seedLive(k.rows(3));
      assert.equal(k.live(), 3);
      dispatch(clearAllData());
      assert.equal(k.live(), 0);
    });

    await check(`${k.label}: a refetch when the connection comes back, and the message goes`, async () => {
      reset();
      world.offline = true;
      world.answer = () => failure('NETWORK_ERROR');
      const m = mount(k.hook, k.arg);
      await fetchOnce(m);
      assert.equal(m.box.current.unavailable, 'needsConnection');
      const before = world.calls.length;
      world.offline = false;
      world.answer = () => k.answerWith(k.rows(3));
      await act(async () => {
        m.rerender();
        await new Promise(r => setTimeout(r, 0));
      });
      assert.equal(world.calls.length, before + 1, 'one more request, made by the reconnect');
      assert.equal(k.shown(m.box.current), 3);
      assert.equal(m.box.current.unavailable, null);
      assert.equal(k.saved('A')?.length, 3);
      // Staying online (a re-render) asks for nothing more.
      await act(async () => {
        m.rerender();
        await new Promise(r => setTimeout(r, 0));
      });
      assert.equal(world.calls.length, before + 1);
      m.unmount();
    });

    await check(`${k.label}: a second learner never sees the first learner's list`, async () => {
      reset('B');
      // Learner A's rows, saved and still in the live slice (a logout does not empty it).
      k.seed('A', k.rows(3, 'a'));
      k.seedLive(k.rows(3, 'a'));
      world.answer = () => failure('NETWORK_ERROR');
      world.offline = true;
      const m = mount(k.hook, k.arg);
      await fetchOnce(m);
      assert.equal(k.shown(m.box.current), 0, 'nothing of A is shown to B');
      assert.equal(m.box.current.unavailable, 'needsConnection');
      assert.equal(k.saved('B'), undefined);
      m.unmount();
      // And with B's own copy, B sees that one.
      reset('B');
      k.seed('A', k.rows(3, 'a'));
      k.seed('B', k.rows(1, 'b'));
      k.seedLive(k.rows(3, 'a'));
      world.answer = () => failure('NETWORK_ERROR');
      world.offline = true;
      const m2 = mount(k.hook, k.arg);
      await fetchOnce(m2);
      assert.equal(k.shown(m2.box.current), 1);
      m2.unmount();
    });
  }

  // ---- the language overlay still works from the saved copy ---------------------
  await check('the saved rows keep their translations: Khmer offline, English after a switch', async () => {
    reset('A', 'km');
    world.offline = true;
    world.answer = () => failure('NETWORK_ERROR');
    dispatch(ListCacheActions.cacheSubjects({ ownerId: 'A', rows: [subjectRow()] as any }));
    const m = mount(useSubject);
    await fetchOnce(m);
    assert.equal(m.box.current.subjects[0].curriculumname, KM(1));
    world.state = { ...world.state, setting: { ...world.state.setting, language: 'en' } };
    m.rerender();
    assert.equal(m.box.current.subjects[0].curriculumname, 'Business basics');
    m.unmount();
  });

  // ---- the module's lessons: what module quizzes read -----------------------------
  await check('lessons of a module: a saved module counts as loaded (lessonsLoadedFor), one that never loaded does not', async () => {
    reset();
    world.offline = true;
    world.answer = () => failure('NETWORK_ERROR');
    const none = mount(useLevel, 'lv1');
    await fetchOnce(none);
    assert.equal(none.box.current.lessonsLoadedFor, undefined);
    none.unmount();
    reset();
    world.offline = true;
    world.answer = () => failure('NETWORK_ERROR');
    dispatch(ListCacheActions.cacheLevel({ ownerId: 'A', unitId: 'lv1', level: levelPayload(2) as any }));
    const saved = mount(useLevel, 'lv1');
    await fetchOnce(saved);
    assert.equal(saved.box.current.lessonsLoadedFor, 'lv1');
    assert.equal(saved.box.current.lessons.length, 2);
    saved.unmount();
  });

  await check('lessons of a module: this learner\'s saved copy is on the very first render, before any fetch runs', async () => {
    reset('A', 'km');
    world.offline = true;
    dispatch(ListCacheActions.cacheLevel({ ownerId: 'A', unitId: 'lv1', level: levelPayload(2) as any }));
    const m = mount(useLevel, 'lv1'); // no fetch called: the first render only
    assert.equal(m.box.current.lessons.length, 2, 'the saved lessons are drawn');
    assert.equal(m.box.current.lessonsLoadedFor, 'lv1', 'and count as known');
    m.unmount();
    // Another learner on the same phone has no copy: nothing is drawn for them.
    reset('B');
    dispatch(ListCacheActions.cacheLevel({ ownerId: 'A', unitId: 'lv1', level: levelPayload(2) as any }));
    const other = mount(useLevel, 'lv1');
    assert.equal(other.box.current.lessons.length, 0);
    assert.equal(other.box.current.lessonsLoadedFor, undefined);
    other.unmount();
  });

  await check('lessons of a module: a screen that lost focus mid-request is not repopulated, but the answer is still saved', async () => {
    reset();
    world.hold = true;
    const m = mount(useLevel, 'lv1');
    let active = true;
    act(() => {
      void m.box.current.fetch(() => active);
    });
    active = false;
    await act(async () => {
      world.pending[0].resolve(wrap(levelPayload(2)));
      await new Promise(r => setTimeout(r, 0));
    });
    assert.equal(world.state.level.lessons.length, 0, 'the live slice is not repopulated');
    assert.equal(world.state.level.loadedLevelId, undefined);
    assert.equal(getCachedLevel('A', 'lv1')(world.state)?.lesson.length, 2, 'but the answer is kept');
    assert.equal(m.box.current.isFetching, false);
    m.unmount();
  });

  await check('grades: a slow answer for a curriculum the screen has left does not fill the one it is on', async () => {
    reset();
    world.hold = true;
    let arg = 'cur1';
    const box: { current: any } = { current: null };
    const Probe = () => {
      box.current = useCourse(arg);
      return null;
    };
    let r!: TestRenderer.ReactTestRenderer;
    act(() => {
      r = TestRenderer.create(h(Probe));
    });
    act(() => {
      void box.current.fetch();
    });
    arg = 'cur2';
    act(() => r.update(h(Probe)));
    act(() => {
      void box.current.fetch();
    });
    await act(async () => {
      world.pending[0].resolve(wrap(courses(5, 'old')));
      await new Promise(rr => setTimeout(rr, 0));
    });
    act(() => r.update(h(Probe)));
    assert.equal(box.current.courses.length, 0, 'the old answer is not shown');
    assert.equal(getCachedCourses('A', 'cur1')(world.state)?.length, 5, 'though it is saved for the curriculum it was for');
    await act(async () => {
      world.pending[1].resolve(wrap(courses(2, 'new')));
      await new Promise(rr => setTimeout(rr, 0));
    });
    act(() => r.update(h(Probe)));
    assert.equal(box.current.courses.length, 2);
    act(() => r.unmount());
  });

  // ---- the lesson's activities ---------------------------------------------------
  const lessonOf = (id: string) => ({ ...lessonRow(), lessonid: id });
  await check('lesson activities: offline with a saved lesson shows it; offline with none says it needs a connection', async () => {
    reset();
    world.offline = true;
    world.answer = () => failure('NETWORK_ERROR');
    dispatch(LessonCacheActions.cacheLesson(lessonOf('ls1') as any));
    const saved = mount(useLesson, 'ls1');
    assert.equal(saved.box.current.unavailable, null, 'a saved lesson: no message, even before it is on screen');
    await fetchOnce(saved);
    assert.equal(saved.box.current.lesson?.lessonid, 'ls1');
    assert.equal(saved.box.current.unavailable, null);
    saved.unmount();

    reset();
    world.offline = true;
    world.hold = true;
    const none = mount(useLesson, 'ls9');
    assert.equal(none.box.current.unavailable, 'needsConnection', 'at once, without waiting for the request');
    none.unmount();
  });

  await check('lesson activities: failures with nothing saved, and the reconnect refetch', async () => {
    for (const [err, reason] of [
      [failure('TIMEOUT_ERROR'), 'needsConnection'],
      [failure('SERVER_ERROR', 500), 'unavailable'],
      [failure('CLIENT_ERROR', 404), 'unavailable'],
    ] as Array<[Error, string]>) {
      reset();
      world.answer = () => err;
      const m = mount(useLesson, 'ls1');
      await fetchOnce(m);
      assert.equal(m.box.current.unavailable, reason, err.message);
      assert.equal(m.box.current.isFetching, false);
      m.unmount();
    }
    // A retry takes the message away while it loads.
    reset();
    world.answer = () => failure('TIMEOUT_ERROR');
    const retry = mount(useLesson, 'ls1');
    await fetchOnce(retry);
    assert.equal(retry.box.current.unavailable, 'needsConnection');
    world.answer = null;
    world.hold = true;
    act(() => {
      void retry.box.current.fetch();
    });
    assert.equal(retry.box.current.unavailable, null, 'loading again: no stale message');
    retry.unmount();
    reset();
    world.offline = true;
    world.answer = () => failure('NETWORK_ERROR');
    const m = mount(useLesson, 'ls1');
    await fetchOnce(m);
    assert.equal(m.box.current.unavailable, 'needsConnection');
    world.offline = false;
    world.answer = () => wrap(lessonOf('ls1'));
    await act(async () => {
      m.rerender();
      await new Promise(r => setTimeout(r, 0));
    });
    assert.equal(m.box.current.lesson?.lessonid, 'ls1', 'the reconnect fetched it');
    assert.equal(m.box.current.unavailable, null);
    assert.ok(getCachedLesson('ls1')(world.state), 'and saved it');
    m.unmount();
  });

  console.log(`\nuseListsOffline: ${passed} checks passed`);
  process.exit(0);
}
main().catch(e => {
  console.error(e);
  process.exit(1);
});
