/**
 * `useLevelSteps` and the module quiz: its presence and question count come
 * from the cached structure of the level, its status and best score from the
 * progress store keyed by the levelid, and `unsynced` from the offline queue.
 * A fetch caches the structure and merges the status; a level without a quiz,
 * a structure cached before module quizzes, and no learner all give null.
 *
 * Runs the REAL hook over the real slices' reducers and selectors, with the
 * API and the focus hook stood in for.
 *
 * Plain script run by `tsx` (package.json `test:modulequiz`). Exits non-zero
 * on the first failed check.
 */
import Module from 'node:module';
import assert from 'node:assert/strict';
import React from 'react';

const h = React.createElement;

const world: {
  state: any;
  dispatched: any[];
  answer: any;
  profile: { schooluserid: string } | null;
} = { state: null, dispatched: [], answer: null, profile: { schooluserid: 'u1' } };

// eslint-disable-next-line import/first
import { activityProgressSlice, ActivityProgressActions, getActivityProgressByUser } from '../../../redux/slices/ActivityProgressSlice';
// eslint-disable-next-line import/first
import { levelStepsSlice, LevelStepsActions, getLevelStepsStructure } from '../../../redux/slices/LevelStepsSlice';
// eslint-disable-next-line import/first
import { pendingResultSlice, getPendingResults, PendingResultActions } from '../../../redux/slices/PendingResultSlice';

let fetchCount = 0;
const api = {
  fetchLevelSteps: async () => {
    fetchCount += 1;
    return { ok: true, data: { data: world.answer } };
  },
};
const extra: Record<string, unknown> = {
  '../api/ApiContext': { __esModule: true, useApi: () => api },
  'expo-router': { __esModule: true, useFocusEffect: () => undefined },
  '@/redux': {
    __esModule: true,
    useAppSelector: (select: (s: unknown) => unknown) => select(world.state),
    useAppDispatch: () => (action: any) => {
      world.dispatched.push(action);
      return action;
    },
  },
  '@/redux/slices': {
    __esModule: true,
    ActivityProgressActions,
    LevelStepsActions,
    getActivityProgressByUser,
    getLevelStepsStructure,
    getPendingResults,
    getProfile: () => world.profile,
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

const useLevelSteps = require('../useLevelSteps').default;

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

const serverAnswer = (levelquiz: unknown) => ({ levelid: 'L1', pass_percentage: 80, levelquiz, lessons: [] });

/** The store as the app holds it, built by running the real reducers over actions. */
function stateAfter(...steps: Array<{ steps?: unknown; local?: any; queued?: any }>) {
  let levelSteps = levelStepsSlice.reducer(undefined, { type: '@@init' });
  let activityProgress = activityProgressSlice.reducer(undefined, { type: '@@init' });
  let pendingResult = pendingResultSlice.reducer(undefined, { type: '@@init' });
  for (const s of steps) {
    if (s.steps) {
      levelSteps = levelStepsSlice.reducer(levelSteps, LevelStepsActions.cacheLevelSteps(s.steps as any));
      activityProgress = activityProgressSlice.reducer(
        activityProgress,
        ActivityProgressActions.mergeServerLevel({ userId: 'u1', response: s.steps as any }),
      );
    }
    if (s.local) activityProgress = activityProgressSlice.reducer(activityProgress, ActivityProgressActions.markLocal(s.local));
    if (s.queued) pendingResult = pendingResultSlice.reducer(pendingResult, PendingResultActions.enqueueResult(s.queued));
  }
  return { levelSteps, activityProgress, pendingResult };
}

function read(levelId: string) {
  const box: { current: any } = { current: null };
  const Probe = () => {
    box.current = useLevelSteps(levelId);
    return null;
  };
  let r!: TestRenderer.ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(h(Probe));
  });
  const value = box.current;
  act(() => r.unmount());
  return { value, box };
}

const queuedResult = (ownerId = 'u1', levelId = 'L1') => ({
  id: 'p1',
  kind: 'levelquiz',
  lessonId: levelId,
  payload: { starttime: 1, result: [] },
  queuedAt: 1,
  attempts: 0,
  ownerId,
});

async function main() {
  const shown = (state: any) => {
    world.state = state;
    const v = read('L1').value.moduleQuiz;
    return [v.status, v.bestPercentage, v.unsynced];
  };
  const todo = serverAnswer({ status: 'todo', attempts: 0, best_percentage: null, question_count: 4 });
  const attempt = { userId: 'u1', activityId: 'L1', status: 'done', bestPercentage: 100 };
  const synced = ActivityProgressActions.markModuleQuizSynced({ userId: 'u1', levelId: 'L1' });

  // The store as the app holds it, then more actions on top of the real reducers.
  const apply = (base: any, ...actions: any[]) => {
    let activityProgress = base.activityProgress;
    for (const a of actions) activityProgress = activityProgressSlice.reducer(activityProgress, a);
    return { ...base, activityProgress };
  };
  const answerAt = (base: any, levelquiz: any, seenSyncSeq: number) =>
    apply(base, ActivityProgressActions.mergeServerLevel({ userId: 'u1', response: serverAnswer(levelquiz) as any, seenSyncSeq }));
  const stale = { status: 'todo', attempts: 0, best_percentage: null, question_count: 4 };
  const fresh = { status: 'done', attempts: 1, best_percentage: 100, question_count: 4 };

  await check('a module with a quiz: count from the structure, status and best score from the store', async () => {
    world.profile = { schooluserid: 'u1' };
    world.state = stateAfter({ steps: serverAnswer({ status: 'inProgress', attempts: 2, best_percentage: 55.4, question_count: 9 }) });
    const { value } = read('L1');
    assert.deepEqual(value.moduleQuiz, { questionCount: 9, status: 'inProgress', bestPercentage: 55, unsynced: false });
  });

  await check('no quiz, or a structure cached before module quizzes: null', async () => {
    world.state = stateAfter({ steps: serverAnswer(null) });
    assert.equal(read('L1').value.moduleQuiz, null);
    world.state = stateAfter({ steps: { levelid: 'L1', pass_percentage: 80, lessons: [] } });
    assert.equal(read('L1').value.moduleQuiz, null);
    world.state = stateAfter();
    assert.equal(read('L1').value.moduleQuiz, null, 'nothing cached yet');
    assert.equal(read('').value.moduleQuiz, null, 'no level (the kids theme passes none)');
  });

  await check('a quiz not started has status todo and no score', async () => {
    world.state = stateAfter({ steps: serverAnswer({ status: 'todo', attempts: 0, best_percentage: null, question_count: 4 }) });
    const { value } = read('L1');
    assert.deepEqual(value.moduleQuiz, { questionCount: 4, status: 'todo', bestPercentage: undefined, unsynced: false });
  });

  await check('done on the device with its result still queued for this learner: unsynced', async () => {
    world.state = stateAfter(
      { steps: serverAnswer({ status: 'todo', attempts: 0, best_percentage: null, question_count: 4 }) },
      { local: { userId: 'u1', activityId: 'L1', status: 'done', bestPercentage: 100 }, queued: queuedResult() },
    );
    const { value } = read('L1');
    assert.equal(value.moduleQuiz.status, 'done');
    assert.equal(value.moduleQuiz.bestPercentage, 100);
    assert.equal(value.moduleQuiz.unsynced, true);
  });

  await check('done and nothing queued, or queued for someone else, or only a failed attempt: not unsynced', async () => {
    const base = serverAnswer({ status: 'todo', attempts: 0, best_percentage: null, question_count: 4 });
    world.state = stateAfter({ steps: base }, { local: { userId: 'u1', activityId: 'L1', status: 'done', bestPercentage: 90 } });
    assert.equal(read('L1').value.moduleQuiz.unsynced, false, 'nothing queued');
    world.state = stateAfter(
      { steps: base },
      { local: { userId: 'u1', activityId: 'L1', status: 'done', bestPercentage: 90 }, queued: queuedResult('u2') },
    );
    assert.equal(read('L1').value.moduleQuiz.unsynced, false, "another learner's result");
    world.state = stateAfter(
      { steps: base },
      { local: { userId: 'u1', activityId: 'L1', status: 'inProgress', bestPercentage: 30 }, queued: queuedResult() },
    );
    assert.equal(read('L1').value.moduleQuiz.unsynced, false, 'a failed attempt is not "done"');
  });

  await check('another learner on the device sees none of this learner\'s status', async () => {
    world.state = stateAfter({ steps: serverAnswer({ status: 'done', attempts: 1, best_percentage: 90, question_count: 4 }) });
    world.profile = { schooluserid: 'u2' };
    const { value } = read('L1');
    assert.equal(value.moduleQuiz.status, 'todo');
    assert.equal(value.moduleQuiz.bestPercentage, undefined);
    world.profile = { schooluserid: 'u1' };
  });

  await check('server answer present and nothing queued: its status and score show, even below what the app marked', async () => {
    const first = serverAnswer({ status: 'inProgress', attempts: 1, best_percentage: 60, question_count: 4 });
    // The app marked 100% and queued it; the server, once it has the result, says 70%.
    world.state = stateAfter(
      { steps: first },
      { local: { userId: 'u1', activityId: 'L1', status: 'done', bestPercentage: 100 }, queued: queuedResult() },
    );
    let v = read('L1').value.moduleQuiz;
    assert.deepEqual([v.status, v.bestPercentage, v.unsynced], ['done', 100, true], 'queued: the on-device value');
    world.state = answerAt(
      apply(stateAfter({ steps: first }, { local: { userId: 'u1', activityId: 'L1', status: 'done', bestPercentage: 100 } }), synced),
      { status: 'inProgress', attempts: 2, best_percentage: 70, question_count: 4 },
      2,
    );
    v = read('L1').value.moduleQuiz;
    assert.deepEqual([v.status, v.bestPercentage, v.unsynced], ['inProgress', 70, false], 'synced: the server\'s value');
  });

  await check('a result queued and then a server answer lands (still lower): the on-device value stands until it syncs', async () => {
    world.state = stateAfter(
      { steps: serverAnswer({ status: 'inProgress', attempts: 1, best_percentage: 60, question_count: 4 }) },
      { local: { userId: 'u1', activityId: 'L1', status: 'done', bestPercentage: 100 }, queued: queuedResult() },
      { steps: serverAnswer({ status: 'inProgress', attempts: 1, best_percentage: 60, question_count: 4 }) },
    );
    const v = read('L1').value.moduleQuiz;
    assert.deepEqual([v.status, v.bestPercentage, v.unsynced], ['done', 100, true]);
  });

  await check('a fresh local attempt before the server has answered shows the on-device value', async () => {
    world.state = stateAfter(
      { steps: serverAnswer({ status: 'todo', attempts: 0, best_percentage: null, question_count: 4 }) },
      { local: { userId: 'u1', activityId: 'L1', status: 'inProgress', bestPercentage: 50 } },
    );
    const v = read('L1').value.moduleQuiz;
    assert.deepEqual([v.status, v.bestPercentage], ['inProgress', 50]);
  });

  await check('fetching caches the structure and merges the status (module quiz included)', async () => {
    world.state = stateAfter();
    world.dispatched = [];
    world.answer = serverAnswer({ status: 'done', attempts: 1, best_percentage: 88, question_count: 6 });
    const { box } = read('L1');
    await act(async () => {
      await box.current.fetchLevelSteps();
    });
    const types = world.dispatched.map(a => a.type);
    assert.ok(types.some((t: string) => t.endsWith('cacheLevelSteps')));
    assert.ok(types.some((t: string) => t.endsWith('mergeServerLevel')));
    const merged = world.dispatched.find(a => a.type.endsWith('mergeServerLevel'));
    assert.equal(merged.payload.response.levelquiz.best_percentage, 88);
    assert.equal(merged.payload.seenSyncSeq, 0, 'the answer carries the counter noted when its request began');
  });

  const queuedState = () => stateAfter({ steps: todo }, { local: attempt, queued: queuedResult() });
  const dequeue = (st: any) => ({ ...st, pendingResult: pendingResultSlice.reducer(st.pendingResult, PendingResultActions.dequeueResult('p1')) });
  const entryOf = (st: any) => (st.activityProgress.byUser.u1 as any).L1;

  await check('queued, flushed, then a stale server answer: the row keeps the local passed value, no badge', async () => {
    let s = answerAt(queuedState(), stale, 1); // begun after the attempt, while the result was still queued
    assert.deepEqual(shown(s), ['done', 100, true], 'queued: local value with the badge');
    s = apply(dequeue(s), synced);
    assert.deepEqual(shown(s), ['done', 100, false], 'flushed: the local value, badge gone, not the stale todo');
  });

  await check('after the flush a fresh server answer replaces the local value', async () => {
    let s = apply(dequeue(answerAt(queuedState(), stale, 1)), synced);
    s = answerAt(s, { status: 'inProgress', attempts: 1, best_percentage: 70, question_count: 4 }, 2);
    assert.deepEqual(shown(s), ['inProgress', 70, false], "the server's own value, even below the app's");
  });

  await check('an answer begun before the attempt, or before the flush, never wins; one begun after does', async () => {
    let s = answerAt(stateAfter({ steps: todo }, { local: attempt }), stale, 0); // begun before the attempt
    assert.equal(entryOf(s).serverStatus, undefined);
    s = apply(s, synced);
    s = answerAt(s, stale, 1); // begun before the result left the queue
    assert.deepEqual(shown(s), ['done', 100, false]);
    s = answerAt(s, stale, 2); // begun once it had
    assert.deepEqual(shown(s), ['todo', undefined, false]);
  });

  await check('a clock that jumps backwards between the flush and the fetch changes nothing', async () => {
    const realNow = Date.now;
    try {
      let t = 5_000_000;
      Date.now = () => t;
      let s = dequeue(apply(queuedState(), synced));
      t = 1_000; // the device clock is corrected backwards on reconnect
      s = answerAt(s, { status: 'done', attempts: 1, best_percentage: 90, question_count: 4 }, 2);
      assert.deepEqual(shown(s), ['done', 90, false], 'the answer begun after the sync still counts');
      s = answerAt(apply(queuedState(), synced), stale, 1);
      assert.equal(entryOf(s).serverStatus, undefined, 'and one begun before it still does not');
    } finally {
      Date.now = realNow;
    }
  });

  await check('an app restart between the flush and the fetch: the saved counter still orders them', async () => {
    const saved = JSON.parse(JSON.stringify(apply(queuedState(), synced).activityProgress)); // written to disk, read back
    let s: any = { ...dequeue(queuedState()), activityProgress: saved };
    // A request begun before the restart is gone with the process; the next one reads the saved counter (2).
    s = answerAt(s, { status: 'done', attempts: 1, best_percentage: 90, question_count: 4 }, 2);
    assert.deepEqual(shown(s), ['done', 90, false], 'not blocked forever');
    // Even a stale capture (the counter as it was before the flush) cannot win.
    s = answerAt({ ...dequeue(queuedState()), activityProgress: JSON.parse(JSON.stringify(apply(queuedState(), synced).activityProgress)) }, stale, 1);
    assert.equal(entryOf(s).serverStatus, undefined);
    // A restart while the result is still queued: the entry stays guarded.
    s = answerAt({ ...queuedState(), activityProgress: JSON.parse(JSON.stringify(queuedState().activityProgress)) }, stale, 1);
    assert.deepEqual(shown(s), ['done', 100, true]);
  });

  await check('an answer that does not count keeps what an earlier counting answer wrote', async () => {
    let s = apply(queuedState(), synced);
    s = answerAt(s, { status: 'inProgress', attempts: 1, best_percentage: 60, question_count: 4 }, 2); // counts
    assert.deepEqual([entryOf(s).serverStatus, entryOf(s).serverBestPercentage], ['inProgress', 60]);
    // A slower request begun before the sync lands afterwards: it does not count, and does not erase.
    s = answerAt(s, stale, 1);
    assert.deepEqual([entryOf(s).serverStatus, entryOf(s).serverBestPercentage], ['inProgress', 60], 'the earlier server fields stay');
    s = dequeue(s);
    assert.deepEqual(shown(s), ['inProgress', 60, false]);
  });

  await check('a new attempt after a sync guards again until its own result leaves the queue', async () => {
    let s = apply(queuedState(), synced);
    s = answerAt(s, fresh, 2);
    s = apply(s, ActivityProgressActions.markLocal({ ...attempt, status: 'inProgress', bestPercentage: 40 } as any));
    assert.deepEqual([entryOf(s).syncSeq, entryOf(s).awaitingSync], [3, true]);
    s = answerAt(s, fresh, 2); // begun before the second attempt: cannot reflect it
    assert.equal(entryOf(s).serverStatus, undefined, 'the attempt set the old server value aside and this answer is not recorded');
    assert.equal(entryOf(s).awaitingSync, true);
  });

  await check('a lesson row or lesson quiz entry is untouched by the guard', async () => {
    let s = stateAfter({ steps: todo }, { local: { userId: 'u1', activityId: 'LQ1', status: 'done' } });
    s = apply(s, ActivityProgressActions.mergeServer({ userId: 'u1', response: { quizzes: [{ lessonquizid: 'LQ1', status: 'inProgress', question_count: 3 }] } as any }));
    const e = (s.activityProgress.byUser.u1 as any).LQ1;
    assert.equal(e.status, 'done');
    assert.equal(e.syncSeq, undefined);
    assert.equal(e.awaitingSync, undefined);
  });

  await check('a batched attempt-and-sync, or a sync alone, while the screen is mounted fetches the steps once', async () => {
    world.profile = { schooluserid: 'u1' };
    world.answer = serverAnswer(fresh);
    const base = stateAfter({ steps: todo });
    world.state = base;
    const box: { current: any } = { current: null };
    const Probe = () => {
      box.current = useLevelSteps('L1');
      return null;
    };
    let r!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      r = TestRenderer.create(h(Probe));
    });
    fetchCount = 0;
    await act(async () => {
      r.update(h(Probe)); // an unrelated re-render
    });
    assert.equal(fetchCount, 0, 'a render alone fetches nothing');
    const attempted = apply(base, ActivityProgressActions.markLocal(attempt as any));
    world.state = attempted;
    await act(async () => {
      r.update(h(Probe));
    });
    assert.equal(fetchCount, 0, 'an attempt awaiting its sync fetches nothing');
    world.dispatched = [];
    world.state = apply(attempted, synced);
    await act(async () => {
      r.update(h(Probe));
    });
    assert.equal(fetchCount, 1, 'one fetch after the sync');
    const m = world.dispatched.find(a => a.type.endsWith('mergeServerLevel'));
    assert.equal(m.payload.seenSyncSeq, 2, 'the fetch notes the counter it began at');
    world.state = apply(world.state, ActivityProgressActions.markLocal(attempt as any), synced);
    fetchCount = 0;
    await act(async () => {
      r.update(h(Probe));
    });
    assert.equal(fetchCount, 1, 'an attempt and its sync landing in one render still fetch once');
    await act(async () => {
      r.update(h(Probe));
    });
    assert.equal(fetchCount, 1, 'and no more on a later render');
    act(() => r.unmount());
  });

  await check('a fetch started after a sync, from a callback made before it, notes the current counter', async () => {
    world.profile = { schooluserid: 'u1' };
    world.answer = serverAnswer(fresh);
    const attempted = apply(stateAfter({ steps: todo }), ActivityProgressActions.markLocal(attempt as any));
    world.state = attempted;
    const box: { current: any } = { current: null };
    const Probe = () => {
      box.current = useLevelSteps('L1');
      return null;
    };
    let r!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      r = TestRenderer.create(h(Probe));
    });
    const before = box.current.fetchLevelSteps; // made while the counter was 1
    world.state = apply(attempted, synced);
    world.dispatched = [];
    await act(async () => {
      r.update(h(Probe));
    });
    await act(async () => {
      await before();
    });
    const seen = world.dispatched.filter(a => a.type.endsWith('mergeServerLevel')).map(a => a.payload.seenSyncSeq);
    assert.ok(seen.length >= 2, 'the sync refetch and the old callback both fetched');
    assert.ok(seen.every(n => n === 2), `every fetch after the sync notes counter 2, saw ${seen}`);
    act(() => r.unmount());
  });

  await check('two attempts queued: an answer between their syncs, then a failed refetch, never shows the older server value', async () => {
    // First attempt (60%), second attempt (100%) queued behind it.
    let s = stateAfter({ steps: todo }, { local: { ...attempt, status: 'inProgress', bestPercentage: 60 }, queued: queuedResult() });
    s = apply(s, ActivityProgressActions.markLocal(attempt as any));
    s = apply(s, synced); // the first leaves the queue; the second is still queued
    s = answerAt(s, { status: 'inProgress', attempts: 1, best_percentage: 60, question_count: 4 }, 3); // counts, but has only the first
    assert.equal(entryOf(s).serverStatus, 'inProgress');
    s = apply(dequeue(s), synced); // the second leaves the queue; its refetch then fails (no answer arrives)
    assert.equal(entryOf(s).serverStatus, undefined, 'the older server status is cleared by the later sync');
    assert.equal(entryOf(s).serverBestPercentage, undefined, 'and the older server score');
    assert.deepEqual(shown(s), ['done', 100, false], 'the row shows the local value, not the first attempt');
  });

  await check('mounting a screen whose result synced earlier adds no fetch of its own (focus does that)', async () => {
    world.state = apply(stateAfter({ steps: todo }, { local: attempt }), synced);
    fetchCount = 0;
    await act(async () => {
      const t = TestRenderer.create(h(() => { useLevelSteps('L1'); return null; }));
      t.unmount();
    });
    assert.equal(fetchCount, 0);
  });

  console.log(`\nuseLevelStepsModuleQuiz: ${passed} checks passed`);
  process.exit(0);
}
main().catch(e => {
  console.error(e);
  process.exit(1);
});
