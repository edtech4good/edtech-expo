/**
 * The learning item's record behind the video screen, with and without a
 * connection. Runs the REAL useLearning with the API, the store and the queue
 * stood in for.
 *
 * Proves: online the record lands (source, progress, `loaded`, status
 * 'ready'); offline and a timeout read 'needsConnection'; a 404 and any other
 * failure read 'unavailable'; an empty answer reads 'unavailable'; none of
 * them throws or leaves an unhandled rejection, and `loaded` stays false (so
 * no media-less completion fires); a retry after a failure recovers; a video
 * item with no file (a record with an empty filename) is still 'ready' with an
 * empty source, as before.
 *
 * Plain script run by `tsx` (package.json `test:offlinepolish`). Exits
 * non-zero on the first failed check.
 */
import Module from 'node:module';
import assert from 'node:assert/strict';
import React from 'react';

const h = React.createElement;

const world = {
  calls: [] as string[],
  answer: undefined as any,
  fail: null as null | { problem?: string; status?: number },
  dispatched: [] as unknown[],
  /** Requests for these ids hang until the test answers them. */
  holds: {} as Record<string, { resolve: (v: unknown) => void; reject: (e: unknown) => void }>,
  answers: {} as Record<string, unknown>,
};
const api = {
  fetchVideoPath: async (id: string) => {
    world.calls.push(id);
    if (id in world.answers) {
      return new Promise((resolve, reject) => {
        world.holds[id] = { resolve, reject };
      });
    }
    if (world.fail) {
      const e: any = new Error('x');
      e.problem = world.fail.problem;
      e.status = world.fail.status;
      throw e;
    }
    return { ok: true, data: world.answer };
  },
};
const extra: Record<string, unknown> = {
  '../api/ApiContext': { __esModule: true, useApi: () => api },
  '../pendingResults': { __esModule: true, queueLearningProgress: () => undefined },
  './useSetting': { __esModule: true, default: () => ({ retrieveFile: async () => '' }) },
  './useResource': { __esModule: true, default: ({ name }: { name: string }) => (name ? `https://media.test/${name}` : '') },
  '@/models': { __esModule: true },
  '@/utils': { __esModule: true, createTimeStamp: () => 't' },
  '@/redux': {
    __esModule: true,
    useAppSelector: () => undefined,
    useAppDispatch: () => (action: unknown) => {
      world.dispatched.push(action);
    },
  },
  '@/redux/slices': {
    __esModule: true,
    ActivityProgressActions: { markLocal: (p: unknown) => ({ type: 'mark', p }) },
    SelectionActions: {
      updateModuleResource: (p: unknown) => ({ type: 'update', p }),
      clearModuleResource: () => ({ type: 'clear' }),
    },
    getModuleResource: () => undefined,
    getProfile: () => ({ schooluserid: 'u1' }),
    getResourcePath: () => '',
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

const useLearning = require('../useLearning').default;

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

function mount(id: string) {
  const box: { current: any } = { current: null };
  const Probe = () => {
    box.current = useLearning(id);
    return null;
  };
  let r!: TestRenderer.ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(h(Probe));
  });
  return { box, unmount: () => act(() => r.unmount()) };
}
const fetchOnce = async (box: any) => {
  await act(async () => {
    await box.current.fetch();
  });
};
const reset = () => {
  world.calls = [];
  world.fail = null;
  world.dispatched = [];
  world.answer = {
    data: {
      lessonlearningid: 'L1',
      lessonlearningfileobject: { filename: 'clip.mp4' },
      studentlearningprogress: { progress: 4200 },
    },
  };
};
const record = (name: string) => ({
  data: { lessonlearningid: name, lessonlearningfileobject: { filename: `${name}.mp4` }, studentlearningprogress: { progress: 1 } },
});
const resourceUpdates = () => world.dispatched.filter((a: any) => a.type === 'update');

async function main() {
  await check('online: the record lands, with its source and progress', async () => {
    reset();
    const { box, unmount } = mount('L1');
    assert.equal(box.current.status, 'loading', 'loading before the first answer');
    await fetchOnce(box);
    assert.deepEqual(world.calls, ['L1']);
    assert.equal(box.current.status, 'ready');
    assert.equal(box.current.loaded, true);
    assert.equal(box.current.source, 'https://media.test/clip.mp4');
    assert.equal(box.current.progress, 4200);
    assert.equal(resourceUpdates().length, 1);
    unmount();
  });

  await check('offline: a connection error reads needsConnection, loaded stays false, nothing thrown', async () => {
    reset();
    world.fail = { problem: 'NETWORK_ERROR' };
    const { box, unmount } = mount('L1');
    await fetchOnce(box);
    assert.equal(box.current.status, 'needsConnection');
    assert.equal(box.current.loaded, false);
    assert.equal(box.current.source, '');
    assert.equal(resourceUpdates().length, 0, 'no record written');
    unmount();
  });

  for (const problem of ['CONNECTION_ERROR', 'TIMEOUT_ERROR']) {
    await check(`${problem}: reads needsConnection`, async () => {
      reset();
      world.fail = { problem };
      const { box, unmount } = mount('L1');
      await fetchOnce(box);
      assert.equal(box.current.status, 'needsConnection');
      assert.equal(box.current.loaded, false);
      unmount();
    });
  }

  await check('a 404 reads unavailable', async () => {
    reset();
    world.fail = { problem: 'CLIENT_ERROR', status: 404 };
    const { box, unmount } = mount('L1');
    await fetchOnce(box);
    assert.equal(box.current.status, 'unavailable');
    assert.equal(box.current.loaded, false);
    unmount();
  });

  await check('any other failure (a 500) reads unavailable', async () => {
    reset();
    world.fail = { problem: 'SERVER_ERROR', status: 500 };
    const { box, unmount } = mount('L1');
    await fetchOnce(box);
    assert.equal(box.current.status, 'unavailable');
    unmount();
  });

  await check('an empty answer reads unavailable', async () => {
    reset();
    world.answer = {};
    const { box, unmount } = mount('L1');
    await fetchOnce(box);
    assert.equal(box.current.status, 'unavailable');
    assert.equal(box.current.loaded, false);
    unmount();
  });

  await check('a retry after a failure recovers', async () => {
    reset();
    world.fail = { problem: 'NETWORK_ERROR' };
    const { box, unmount } = mount('L1');
    await fetchOnce(box);
    assert.equal(box.current.status, 'needsConnection');
    world.fail = null;
    await fetchOnce(box);
    assert.equal(box.current.status, 'ready');
    assert.equal(box.current.loaded, true);
    assert.deepEqual(world.calls, ['L1', 'L1']);
    unmount();
  });

  await check('a video item with no file is still ready, with an empty source (it completes on open, as before)', async () => {
    reset();
    world.answer = { data: { lessonlearningid: 'L1', lessonlearningfileobject: { filename: '' } } };
    const { box, unmount } = mount('L1');
    await fetchOnce(box);
    assert.equal(box.current.status, 'ready');
    assert.equal(box.current.loaded, true);
    assert.equal(box.current.source, '');
    unmount();
  });

  // Two items on one mounted hook (the selection changed without a remount).
  function mountSwitching(first: string) {
    const box: { current: any } = { current: null };
    let id = first;
    const Probe = () => {
      box.current = useLearning(id);
      return null;
    };
    let r!: TestRenderer.ReactTestRenderer;
    act(() => {
      r = TestRenderer.create(h(Probe));
    });
    return {
      box,
      switchTo: (next: string) => {
        id = next;
        act(() => r.update(h(Probe)));
      },
      unmount: () => act(() => r.unmount()),
    };
  }
  const settleHeld = async (id: string, how: 'resolve' | 'reject', value: unknown) => {
    await act(async () => {
      world.holds[id][how](value);
      await Promise.resolve();
      await Promise.resolve();
    });
  };

  await check('item A\'s late answer does not change item B\'s source or status', async () => {
    reset();
    world.answers = { A: 1 };
    const { box, switchTo, unmount } = mountSwitching('A');
    const fetchA = box.current.fetch;
    let pendingA!: Promise<void>;
    await act(async () => { pendingA = fetchA(); await Promise.resolve(); });
    switchTo('B');
    world.answer = record('B');
    await fetchOnce(box);
    assert.equal(box.current.source, 'https://media.test/B.mp4');
    assert.equal(box.current.status, 'ready');
    const updatesBefore = resourceUpdates().length;
    await settleHeld('A', 'resolve', { ok: true, data: record('A') });
    await pendingA;
    assert.equal(box.current.source, 'https://media.test/B.mp4', 'B keeps its source');
    assert.equal(box.current.status, 'ready');
    assert.equal(box.current.loaded, true);
    assert.equal(resourceUpdates().length, updatesBefore, 'A wrote no record');
    unmount();
    world.answers = {};
  });

  await check('item A\'s late failure does not change item B\'s status', async () => {
    reset();
    world.answers = { A: 1 };
    const { box, switchTo, unmount } = mountSwitching('A');
    const fetchA = box.current.fetch;
    let pendingA!: Promise<void>;
    await act(async () => { pendingA = fetchA(); await Promise.resolve(); });
    switchTo('B');
    world.answer = record('B');
    await fetchOnce(box);
    assert.equal(box.current.status, 'ready');
    await settleHeld('A', 'reject', Object.assign(new Error('x'), { problem: 'NETWORK_ERROR' }));
    await pendingA;
    assert.equal(box.current.status, 'ready', 'B is not told it needs a connection');
    assert.equal(box.current.loaded, true);
    unmount();
    world.answers = {};
  });

  await check('an answer that lands after unmount writes nothing', async () => {
    reset();
    world.answers = { A: 1 };
    const { box, unmount } = mountSwitching('A');
    let pendingA!: Promise<void>;
    await act(async () => { pendingA = box.current.fetch(); await Promise.resolve(); });
    unmount();
    const before = world.dispatched.length;
    await world.holds.A.resolve({ ok: true, data: record('A') });
    await pendingA;
    assert.equal(world.dispatched.length, before, 'no record written after unmount');
    world.answers = {};
  });

  console.log(`\nuseLearningOffline: ${passed} checks passed`);
  process.exit(0);
}
main().catch(e => {
  console.error(e);
  process.exit(1);
});
