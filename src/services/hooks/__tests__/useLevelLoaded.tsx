/**
 * `useLevel` and "this level's lessons are known". The signal is the levelid
 * whose lessons the store holds: set when the fetch for that levelid succeeds,
 * even when the server sends no `level` row (it sends none for a level with no
 * quiz question) or no lessons; not set by a failed fetch; cleared with the
 * level; and one level's load never counts for another levelid.
 *
 * Runs the REAL hook over the real level and setting reducers, with the API
 * stood in for.
 *
 * Plain script run by `tsx` (package.json `test:modulequiz`). Exits non-zero
 * on the first failed check.
 */
import Module from 'node:module';
import assert from 'node:assert/strict';
import React from 'react';

// eslint-disable-next-line import/first
import { levelSlice, LevelActions } from '../../../redux/slices/LevelSlice';
// eslint-disable-next-line import/first
import { settingSlice } from '../../../redux/slices/SettingSlice';
// eslint-disable-next-line import/first
import { listCacheSlice, ListCacheActions, getCachedLevel } from '../../../redux/slices/ListCacheSlice';

const h = React.createElement;
const rootReduce = (s: any, a: any) => ({
  level: levelSlice.reducer(s.level, a),
  setting: settingSlice.reducer(s.setting, a),
  listCache: listCacheSlice.reducer(s.listCache, a),
  authentication: { profile: { schooluserid: 'A' } },
});
let state: any = rootReduce({}, { type: '@@init' });
const dispatch = (a: any) => {
  state = rootReduce(state, a);
  return a;
};
let answer: any;
const api = { fetchLevels: async (_id: string) => answer };

const getLevel = require('../../../redux/slices/LevelSlice').getLevel;
const extra: Record<string, unknown> = {
  './useConnectivity': { __esModule: true, default: () => ({ isOffline: false }) },
  '../api/ApiContext': { __esModule: true, useApi: () => api },
  '@/redux': {
    __esModule: true,
    useAppSelector: (select: (s: unknown) => unknown) => select(state),
    useAppDispatch: () => dispatch,
  },
  '@/redux/slices': { __esModule: true, getLevel, LevelActions, getProfile: (s: any) => s.authentication.profile, getSelectedLanguage: (s: any) => s.setting?.language ?? 'en', getCachedLevel, ListCacheActions, SelectionActions: { selectLesson: (l: unknown) => ({ type: 'x', payload: l }) } },
};
const anyModule = Module as any;
const load = anyModule._load;
anyModule._load = function (request: string, ...rest: unknown[]) {
  if (request in extra) return extra[request];
  return load.call(this, request, ...rest);
};

// eslint-disable-next-line import/first
import TestRenderer, { act } from 'react-test-renderer';
const useLevel = require('../useLevel').default;

let passed = 0;
async function check(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    passed += 1;
    console.log(`ok  ${name}`);
  } catch (e) {
    console.error(`FAIL ${name}`);
    throw e;
  }
}

function hook(levelId: string) {
  const box: { current: any } = { current: null };
  const Probe = () => {
    box.current = useLevel(levelId);
    return null;
  };
  let r!: TestRenderer.ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(h(Probe));
  });
  return { box, unmount: () => act(() => r.unmount()) };
}
const fresh = () => {
  state = rootReduce({}, { type: '@@init' });
};
const lessonRow = (id: string) => ({ lessonid: id, lessonorder: 1 });

async function main() {
  await check('before any fetch: not known', async () => {
    fresh();
    const { box, unmount } = hook('L1');
    assert.equal(box.current.lessonsLoadedFor, undefined);
    unmount();
  });

  await check('a fetch that lands with level null (a level with no quiz) still makes its lessons known', async () => {
    fresh();
    answer = { ok: true, data: { data: { lesson: [lessonRow('a')], level: null, level_has_quiz: false } } };
    const { box, unmount } = hook('L1');
    await act(async () => {
      await box.current.fetch();
    });
    unmount();
    const after = hook('L1');
    assert.equal(after.box.current.lessonsLoadedFor, 'L1');
    assert.ok(!after.box.current.level, 'there is no level row');
    assert.equal(after.box.current.lessons.length, 1);
    after.unmount();
  });

  await check('a level with no lessons at all, once fetched, is known (and empty)', async () => {
    fresh();
    answer = { ok: true, data: { data: { lesson: [], level: null, level_has_quiz: false } } };
    const { box, unmount } = hook('L2');
    await act(async () => {
      await box.current.fetch();
    });
    unmount();
    const after = hook('L2');
    assert.equal(after.box.current.lessonsLoadedFor, 'L2');
    assert.deepEqual(after.box.current.lessons, []);
    after.unmount();
  });

  await check('a failed fetch (offline) leaves it unknown', async () => {
    fresh();
    answer = { ok: false, data: undefined };
    const { box, unmount } = hook('L1');
    await act(async () => {
      await box.current.fetch();
    });
    unmount();
    assert.equal(hook('L1').box.current.lessonsLoadedFor, undefined);
  });

  await check('one level\'s load does not count for another levelid; clear() forgets it', async () => {
    fresh();
    answer = { ok: true, data: { data: { lesson: [lessonRow('a')], level: null, level_has_quiz: false } } };
    const first = hook('L1');
    await act(async () => {
      await first.box.current.fetch();
    });
    first.unmount();
    const other = hook('L2');
    assert.equal(other.box.current.lessonsLoadedFor, 'L1', 'the store holds L1\'s lessons');
    assert.notEqual(other.box.current.lessonsLoadedFor, 'L2', 'so L2 is not known');
    await act(async () => {
      await other.box.current.clear();
    });
    other.unmount();
    assert.equal(state.level.loadedLevelId, undefined, 'the live slice forgot it');
    // This learner's saved copy of L1 (kept by the fetch above) counts as known on the first render;
    // a level with no saved copy does not.
    assert.equal(hook('L1').box.current.lessonsLoadedFor, 'L1');
    assert.equal(hook('L3').box.current.lessonsLoadedFor, undefined);
  });

  console.log(`\nuseLevelLoaded: ${passed} checks passed`);
  process.exit(0);
}
main().catch(e => {
  console.error(e);
  process.exit(1);
});
