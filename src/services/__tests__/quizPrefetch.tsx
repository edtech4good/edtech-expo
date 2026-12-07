/**
 * Keeping quizzes on the device ahead of need: prefetchQuiz (one quiet fetch
 * into the cache) and the useQuizPrefetch hook the lesson and module screens
 * run on focus. Proves: it fires once per focus while online for each quiz,
 * not at all offline, not again on a re-render, again after the screen is
 * left and re-entered, once the connection returns for a screen focused
 * offline; a failed fetch shows nothing and throws nothing (and a quiz the
 * server no longer has leaves the cache); the lesson screen passes its
 * quizzes' ids and the module screen the level id.
 *
 * Plain script run by `tsx` (package.json `test:offlinequiz`). Exits non-zero
 * on the first failed check.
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
  /** What the cache already holds, by key. */
  kept: {} as Record<string, unknown>,
};
const api = {
  fetchLevelQuiz: async (id: string) => {
    world.calls.push(`level:${id}`);
    if (world.fail) throw Object.assign(new Error('x'), world.fail);
    return { ok: true, data: { data: { levelquizquestions: [{ levelquizquestionid: 'a', levelquizquestionorder: 1 }] } } };
  },
  fetchQuiz: async (id: string) => {
    world.calls.push(`lesson:${id}`);
    if (world.fail) throw Object.assign(new Error('x'), world.fail);
    return { ok: true, data: { data: [{ lessonquizquestionid: 'a', lessonquizquestionorder: 1 }] } };
  },
};
const extra: Record<string, unknown> = {
  '../api/ApiContext': { __esModule: true, useApi: () => api },
  './useConnectivity': { __esModule: true, default: () => ({ isOffline: world.offline }) },
  '@/redux': {
    __esModule: true,
    useAppDispatch: () => (a: unknown) => world.dispatched.push(a),
    useAppSelector: (select: (s: unknown) => unknown) => select({ quizCache: { byKey: world.kept } }),
  },
  // The focus effect of expo-router: runs when the screen is focused and again when its callback changes.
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
  world.kept = {};
};
const settle = () => act(async () => { await new Promise(r => setTimeout(r, 0)); });
const types = () => world.dispatched.map(a => a.type.split('/')[1]);

function mount(kind: 'lesson' | 'level', ids: string[]) {
  const Probe = ({ list }: { list: string[] }) => {
    useQuizPrefetch(kind, list);
    return null;
  };
  let r!: TestRenderer.ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(h(Probe, { list: ids }));
  });
  return {
    // A parent re-render hands over a new array with the same ids.
    rerender: (list: string[] = [...ids]) => act(() => r.update(h(Probe, { list }))),
    unmount: () => act(() => r.unmount()),
  };
}

async function main() {
  await check('online: each quiz of the screen is fetched once and written to the cache', async () => {
    reset();
    const m = mount('lesson', ['A', 'B']);
    await settle();
    assert.deepEqual(world.calls.sort(), ['lesson:A', 'lesson:B']);
    assert.deepEqual(types(), ['cacheQuiz', 'cacheQuiz']);
    assert.deepEqual(world.dispatched.map(a => a.payload.id).sort(), ['A', 'B']);
    assert.ok(world.dispatched.every(a => a.payload.kind === 'lesson'));
    m.unmount();
  });

  await check('the module quiz is fetched under the level kind', async () => {
    reset();
    const m = mount('level', ['L1']);
    await settle();
    assert.deepEqual(world.calls, ['level:L1']);
    assert.equal(world.dispatched[0].payload.kind, 'level');
    m.unmount();
  });

  await check('a re-render of the same screen does not fetch again', async () => {
    reset();
    const m = mount('lesson', ['A', 'B']);
    await settle();
    m.rerender();
    m.rerender(['A', 'B']);
    await settle();
    assert.equal(world.calls.length, 2);
    m.unmount();
  });

  await check('offline: nothing is fetched and nothing is shown', async () => {
    reset();
    world.offline = true;
    const m = mount('lesson', ['A']);
    await settle();
    assert.deepEqual(world.calls, []);
    assert.deepEqual(world.dispatched, []);
    m.unmount();
  });

  await check('a screen focused offline fetches once the connection is back', async () => {
    reset();
    world.offline = true;
    const m = mount('lesson', ['A']);
    await settle();
    world.offline = false;
    m.rerender();
    await settle();
    assert.deepEqual(world.calls, ['lesson:A']);
    m.rerender();
    await settle();
    assert.equal(world.calls.length, 1, 'and only once');
    m.unmount();
  });

  await check('a lesson with no quiz fetches nothing', async () => {
    reset();
    const m = mount('lesson', []);
    await settle();
    assert.deepEqual(world.calls, []);
    m.unmount();
  });

  await check('focus again (the screen mounts again) fetches again', async () => {
    reset();
    mount('lesson', ['A']).unmount();
    await settle();
    mount('lesson', ['A']).unmount();
    await settle();
    assert.equal(world.calls.length, 2);
  });

  await check('a failed fetch is silent: no error, nothing written, no retry', async () => {
    reset();
    world.fail = { problem: 'NETWORK_ERROR' };
    const m = mount('lesson', ['A']);
    await settle();
    await settle();
    assert.equal(world.calls.length, 1, 'tried once, no retry');
    assert.deepEqual(world.dispatched, []);
    m.unmount();
  });

  await check('a server error is silent too', async () => {
    reset();
    world.fail = { problem: 'SERVER_ERROR', status: 500 };
    const m = mount('level', ['L1']);
    await settle();
    assert.deepEqual(world.dispatched, []);
    m.unmount();
  });

  await check('a quiz the server no longer has (404) leaves the cache', async () => {
    reset();
    world.fail = { problem: 'CLIENT_ERROR', status: 404 };
    const m = mount('lesson', ['A']);
    await settle();
    assert.deepEqual(types(), ['removeCachedQuiz']);
    m.unmount();
  });

  await check('rows equal to the kept copy are not dispatched again; changed rows are', async () => {
    reset();
    const same = [{ lessonquizquestionid: 'a', lessonquizquestionorder: 1 }];
    world.kept = { 'lesson:A': same, 'lesson:B': [{ lessonquizquestionid: 'old', lessonquizquestionorder: 1 }] };
    const m = mount('lesson', ['A', 'B']);
    await settle();
    assert.deepEqual(world.calls.sort(), ['lesson:A', 'lesson:B'], 'both are still fetched');
    assert.deepEqual(world.dispatched.map(a => a.payload.id), ['B'], 'only the changed one is written');
    m.unmount();
  });

  await check('prefetchQuiz: an answer with no questions is not stored', async () => {
    const wrote: unknown[] = [];
    const dropped: unknown[] = [];
    await prefetchQuiz(
      { fetchQuiz: async () => ({ data: { data: [] } }), fetchLevelQuiz: async () => ({}) },
      { cache: (...a: unknown[]) => wrote.push(a), drop: (...a: unknown[]) => dropped.push(a) },
      'lesson',
      'A',
    );
    assert.deepEqual(wrote, []);
    assert.equal(dropped.length, 1);
  });

  console.log(`\nquizPrefetch: ${passed} checks passed`);
  process.exit(0);
}
main().catch(e => {
  console.error(e);
  process.exit(1);
});
