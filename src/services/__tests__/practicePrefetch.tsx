/**
 * Keeping a lesson's practices on the device ahead of need: the same quiet
 * prefetch as the quizzes (useQuizPrefetch, kind 'practice'), fetching
 * question/practice/:id into the cache. Proves: online, each practice of the
 * screen is fetched once and written under the practice kind; not again on a
 * re-render; never offline; again once the connection returns for a screen
 * focused offline; a failed fetch shows nothing and throws nothing; a
 * practice the server no longer has leaves the cache; an answer with no
 * questions is not stored.
 *
 * Plain script run by `tsx` (package.json `test:offlinepractice`). Exits
 * non-zero on the first failed check.
 */
import Module from 'node:module';
import assert from 'node:assert/strict';
import React from 'react';

const h = React.createElement;

const world = {
  offline: false,
  calls: [] as string[],
  fail: null as null | { problem?: string; status?: number },
  dispatched: [] as any[],
};
const api = {
  fetchPractice: async (id: string) => {
    world.calls.push(`practice:${id}`);
    if (world.fail) throw Object.assign(new Error('x'), world.fail);
    return { ok: true, data: { data: [{ lessonpracticequestionid: 'b', lessonpracticequestionorder: 2 }, { lessonpracticequestionid: 'a', lessonpracticequestionorder: 1 }] } };
  },
  fetchQuiz: async () => ({}),
  fetchLevelQuiz: async () => ({}),
};
const extra: Record<string, unknown> = {
  '../api/ApiContext': { __esModule: true, useApi: () => api },
  './useConnectivity': { __esModule: true, default: () => ({ isOffline: world.offline }) },
  '@/redux': {
    __esModule: true,
    useAppDispatch: () => (a: unknown) => world.dispatched.push(a),
    useAppSelector: () => undefined,
  },
  'expo-router': { __esModule: true, useFocusEffect: (cb: () => void) => React.useEffect(cb, [cb]) },
};
const anyModule = Module as any;
const load = anyModule._load;
anyModule._load = function (request: string, ...rest: unknown[]) {
  if (request in extra) return extra[request];
  return load.call(this, request, ...rest);
};

// eslint-disable-next-line import/first
import TestRenderer, { act } from 'react-test-renderer';

const useQuizPrefetch = require('../hooks/useQuizPrefetch').default;
const { prefetchQuiz } = require('../quizFetch');

process.on('unhandledRejection', e => {
  console.error('UNHANDLED REJECTION', e);
  process.exit(1);
});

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
const reset = () => {
  world.offline = false;
  world.calls = [];
  world.fail = null;
  world.dispatched = [];
};
const settle = () => act(async () => { await new Promise(r => setTimeout(r, 0)); });
const types = () => world.dispatched.map(a => a.type.split('/')[1]);

function mount(ids: string[]) {
  const Probe = ({ list }: { list: string[] }) => {
    useQuizPrefetch('practice', list);
    return null;
  };
  let r!: TestRenderer.ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(h(Probe, { list: ids }));
  });
  return {
    rerender: (list: string[] = [...ids]) => act(() => r.update(h(Probe, { list }))),
    unmount: () => act(() => r.unmount()),
  };
}

async function main() {
  await check('online: each practice of the screen is fetched once and written to the cache as a practice', async () => {
    reset();
    const m = mount(['A', 'B']);
    await settle();
    assert.deepEqual(world.calls.sort(), ['practice:A', 'practice:B']);
    assert.deepEqual(types(), ['cacheQuiz', 'cacheQuiz']);
    assert.ok(world.dispatched.every(a => a.payload.kind === 'practice'));
    assert.deepEqual(world.dispatched[0].payload.rows.map((r: any) => r.lessonpracticequestionid), ['a', 'b'], 'in author order');
    m.unmount();
  });

  await check('a re-render of the same screen does not fetch again', async () => {
    reset();
    const m = mount(['A', 'B']);
    await settle();
    m.rerender();
    m.rerender(['A', 'B']);
    await settle();
    assert.equal(world.calls.length, 2);
    m.unmount();
  });

  await check('offline: nothing is fetched and nothing is written', async () => {
    reset();
    world.offline = true;
    const m = mount(['A']);
    await settle();
    assert.deepEqual(world.calls, []);
    assert.deepEqual(world.dispatched, []);
    m.unmount();
  });

  await check('a screen focused offline fetches once the connection is back, and only once', async () => {
    reset();
    world.offline = true;
    const m = mount(['A']);
    await settle();
    world.offline = false;
    m.rerender();
    await settle();
    m.rerender();
    await settle();
    assert.deepEqual(world.calls, ['practice:A']);
    m.unmount();
  });

  await check('a lesson with no practice fetches nothing', async () => {
    reset();
    const m = mount([]);
    await settle();
    assert.deepEqual(world.calls, []);
    m.unmount();
  });

  await check('focus again (the screen mounts again) fetches again', async () => {
    reset();
    mount(['A']).unmount();
    await settle();
    mount(['A']).unmount();
    await settle();
    assert.equal(world.calls.length, 2);
  });

  await check('a failed fetch is silent: no error, nothing written, no retry', async () => {
    reset();
    world.fail = { problem: 'NETWORK_ERROR' };
    const m = mount(['A']);
    await settle();
    await settle();
    assert.equal(world.calls.length, 1);
    assert.deepEqual(world.dispatched, []);
    world.fail = { problem: 'SERVER_ERROR', status: 500 };
    mount(['B']).unmount();
    await settle();
    assert.deepEqual(world.dispatched, []);
    m.unmount();
  });

  await check('a practice the server no longer has (404) leaves the cache', async () => {
    reset();
    world.fail = { problem: 'CLIENT_ERROR', status: 404 };
    const m = mount(['A']);
    await settle();
    assert.deepEqual(types(), ['removeCachedQuiz']);
    assert.equal(world.dispatched[0].payload.kind, 'practice');
    m.unmount();
  });

  await check('an answer with no questions is not stored (and an old copy is dropped)', async () => {
    const wrote: unknown[] = [];
    const dropped: unknown[] = [];
    await prefetchQuiz(
      { fetchPractice: async () => ({ data: { data: [] } }), fetchQuiz: async () => ({}), fetchLevelQuiz: async () => ({}) },
      { cache: (...a: unknown[]) => wrote.push(a), drop: (...a: unknown[]) => dropped.push(a) },
      'practice',
      'A',
    );
    assert.deepEqual(wrote, []);
    assert.equal(dropped.length, 1);
  });

  console.log(`\npracticePrefetch: ${passed} checks passed`);
  process.exit(0);
}
main().catch(e => {
  console.error(e);
  process.exit(1);
});
