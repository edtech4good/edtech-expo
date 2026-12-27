/**
 * The offline queue's flush with a module quiz in it: submitResult enqueues
 * under the 'levelquiz' kind and posts it to the level route; a failure
 * offline leaves it queued and reports not synced; a later flush (the
 * reconnect) sends it and clears it; a rejected one is counted and kept, and
 * does not block the results queued behind it.
 *
 * Runs the REAL submitResult / flushPendingResults over the real pending
 * results reducer, with the store wrapper, the API and react-native stood in
 * for.
 *
 * Plain script run by `tsx` (package.json `test:modulequiz`). Exits non-zero
 * on the first failed check.
 */
import Module from 'node:module';
import assert from 'node:assert/strict';

// ---- the store: the real reducer behind getState / dispatch ---------------
// eslint-disable-next-line import/first
import { activityProgressSlice, ActivityProgressActions } from '../../redux/slices/ActivityProgressSlice';
// eslint-disable-next-line import/first
import {
  pendingResultSlice,
  getPendingResults,
  PendingResultActions,
  type PendingResultItem,
} from '../../redux/slices/PendingResultSlice';

const freshState = () => ({
  pendingResult: pendingResultSlice.reducer(undefined, { type: '@@init' }),
  activityProgress: activityProgressSlice.reducer(undefined, { type: '@@init' }),
});
let state = freshState();
const store = {
  getState: () => state,
  dispatch: (action: any) => {
    state = {
      pendingResult: pendingResultSlice.reducer(state.pendingResult, action),
      activityProgress: activityProgressSlice.reducer(state.activityProgress, action),
    };
    return action;
  },
};
let profile: { schooluserid: string; schooluserrole?: number } | null = { schooluserid: 'u1', schooluserrole: 4 };

const extra: Record<string, unknown> = {
  'react-native': { __esModule: true, Alert: { alert: () => undefined }, Platform: { OS: 'android' } },
  '@/redux': { __esModule: true, store },
  '@/redux/slices': {
    __esModule: true,
    getPendingResults,
    PendingResultActions,
    ActivityProgressActions,
    getProfile: () => profile,
  },
};
const anyModule = Module as any;
const load = anyModule._load;
anyModule._load = function (request: string, ...rest: unknown[]) {
  if (request in extra) return extra[request];
  return load.call(this, request, ...rest);
};

const { submitResult, flushPendingResults } = require('../pendingResults');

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

type Behaviour = 'ok' | 'offline' | { status: number };
function fakeApi(behaviour: (route: string, id: string) => Behaviour) {
  const calls: Array<[string, string, unknown]> = [];
  const make = (route: string) => async (id: string, payload: unknown) => {
    calls.push([route, id, payload]);
    const b = behaviour(route, id);
    if (b === 'ok') return { ok: true };
    throw Object.assign(new Error(b === 'offline' ? 'Cannot reach API' : 'rejected'), b === 'offline' ? { status: null } : b);
  };
  return {
    api: {
      savePracticeResult: make('practice'),
      saveVideoProgress: make('learning'),
      saveQuizResult: make('quiz'),
      saveLevelQuizResult: make('levelquiz'),
    } as any,
    calls,
  };
}
const reset = () => {
  state = freshState();
  profile = { schooluserid: 'u1', schooluserrole: 4 };
};
const queue = (): PendingResultItem[] => getPendingResults(state as any);
const payload = (levelId: string) => ({
  starttime: 1,
  endtime: 2,
  result: [{ iscorrect: true, levelid: levelId, levelquizquestionid: 'lqq1', questionid: 'q1' }],
});

async function main() {
  await check('online: a module quiz is posted to the level route and leaves the queue', async () => {
    reset();
    const { api, calls } = fakeApi(() => 'ok');
    const out = await submitResult(api, { kind: 'levelquiz', lessonId: 'L1', payload: payload('L1') });
    assert.equal(out.synced, true);
    assert.deepEqual(calls.map(c => [c[0], c[1]]), [['levelquiz', 'L1']]);
    assert.deepEqual(calls[0][2], payload('L1'));
    assert.equal(queue().length, 0);
  });

  await check('offline: it stays queued as a levelquiz for this learner, reported not synced', async () => {
    reset();
    const { api } = fakeApi(() => 'offline');
    const out = await submitResult(api, { kind: 'levelquiz', lessonId: 'L1', payload: payload('L1') });
    assert.equal(out.synced, false);
    assert.equal(queue().length, 1);
    assert.equal(queue()[0].kind, 'levelquiz');
    assert.equal(queue()[0].lessonId, 'L1');
    assert.equal(queue()[0].ownerId, 'u1');
    assert.equal(queue()[0].attempts, 0, 'offline is not an attempt');
  });

  await check('reconnect: the next flush sends it to the level route and clears it', async () => {
    const { api, calls } = fakeApi(() => 'ok');
    await flushPendingResults(api);
    assert.deepEqual(calls.map(c => [c[0], c[1]]), [['levelquiz', 'L1']]);
    assert.equal(queue().length, 0);
  });

  await check('a rejected module quiz is counted and kept, and does not block the result behind it', async () => {
    reset();
    const bad = fakeApi(route => (route === 'levelquiz' ? { status: 400 } : 'offline'));
    await submitResult(bad.api, { kind: 'levelquiz', lessonId: 'L1', payload: payload('L1') });
    await submitResult(bad.api, { kind: 'quiz', lessonId: 'LQ1', payload: { starttime: 1, result: [] } });
    assert.deepEqual(queue().map(i => i.kind), ['levelquiz', 'quiz']);
    // Each submit flushes the whole queue, so the refused one was tried once per flush.
    assert.equal(queue()[0].attempts, 2, 'the 400 was counted each time');
    // Later the lesson quiz can go through while the module quiz is still refused.
    const next = fakeApi(route => (route === 'levelquiz' ? { status: 400 } : 'ok'));
    await flushPendingResults(next.api);
    assert.deepEqual(next.calls.map(c => c[0]), ['levelquiz', 'quiz']);
    assert.deepEqual(queue().map(i => i.kind), ['levelquiz'], 'the lesson quiz went; the refused one is kept');
    assert.equal(queue()[0].attempts, 3);
  });

  await check('an offline stop keeps the order: nothing behind it is sent', async () => {
    reset();
    const down = fakeApi(() => 'offline');
    await submitResult(down.api, { kind: 'levelquiz', lessonId: 'L1', payload: payload('L1') });
    await submitResult(down.api, { kind: 'quiz', lessonId: 'LQ1', payload: { starttime: 1, result: [] } });
    assert.deepEqual(down.calls.map(c => c[0]), ['levelquiz', 'levelquiz'], 'the second flush stopped at the first item');
    assert.equal(queue().length, 2);
  });

  await check('another learner\'s queued module quiz is not sent by this one', async () => {
    reset();
    profile = { schooluserid: 'u2', schooluserrole: 4 };
    const down = fakeApi(() => 'offline');
    await submitResult(down.api, { kind: 'levelquiz', lessonId: 'L1', payload: payload('L1') });
    profile = { schooluserid: 'u1', schooluserrole: 4 };
    const up = fakeApi(() => 'ok');
    await flushPendingResults(up.api);
    assert.deepEqual(up.calls, []);
    assert.equal(queue().length, 1);
  });

  await check('a module quiz leaving the queue moves the entry from awaiting sync to synced; still queued, it does not', async () => {
    reset();
    const mark = () =>
      store.dispatch(
        ActivityProgressActions.markLocal({ userId: 'u1', activityId: 'L1', status: 'done', bestPercentage: 100 }),
      );
    mark();
    const entry = () => (state.activityProgress.byUser.u1 as any).L1;
    const down = fakeApi(() => 'offline');
    await submitResult(down.api, { kind: 'levelquiz', lessonId: 'L1', payload: payload('L1') });
    assert.deepEqual([entry().syncSeq, entry().awaitingSync], [1, true], 'queued: still awaiting');
    await flushPendingResults(fakeApi(() => 'ok').api);
    assert.deepEqual([entry().syncSeq, entry().awaitingSync], [2, false], 'accepted: counted and released');
  });

  await check('a module quiz dropped as refused also releases the entry; a lesson quiz touches no counter', async () => {
    reset();
    store.dispatch(
      ActivityProgressActions.markLocal({ userId: 'u1', activityId: 'L1', status: 'done', bestPercentage: 100 }),
    );
    store.dispatch(ActivityProgressActions.markLocal({ userId: 'u1', activityId: 'LQ1', status: 'done' }));
    const old = Date.now() - 2 * 24 * 60 * 60 * 1000;
    store.dispatch(
      PendingResultActions.enqueueResult({
        id: 'old', kind: 'levelquiz', lessonId: 'L1', payload: payload('L1') as any, queuedAt: old, attempts: 20, ownerId: 'u1',
      }),
    );
    await flushPendingResults(fakeApi(() => ({ status: 400 })).api);
    assert.equal(queue().length, 0, 'dropped');
    assert.deepEqual([(state.activityProgress.byUser.u1 as any).L1.syncSeq, (state.activityProgress.byUser.u1 as any).L1.awaitingSync], [2, false]);
    await submitResult(fakeApi(() => 'ok').api, { kind: 'quiz', lessonId: 'LQ1', payload: { starttime: 1, result: [] } });
    assert.equal((state.activityProgress.byUser.u1 as any).LQ1.syncSeq, undefined);
  });

  await check('staff who sign in while one result is being sent: the next one stays', async () => {
    reset();
    const down = fakeApi(() => 'offline');
    await submitResult(down.api, { kind: 'quiz', lessonId: 'LQ1', payload: { starttime: 1, result: [] } });
    await submitResult(down.api, { kind: 'quiz', lessonId: 'LQ2', payload: { starttime: 1, result: [] } });
    assert.equal(queue().length, 2);
    const { api, calls } = fakeApi(() => {
      profile = { schooluserid: 'u1', schooluserrole: 2 };
      return 'ok';
    });
    await flushPendingResults(api);
    assert.deepEqual(calls.map(c => c[1]), ['LQ1']);
    assert.deepEqual(queue().map(i => i.lessonId), ['LQ2']);
  });

  console.log(`\npendingResultsFlush: ${passed} checks passed`);
  process.exit(0);
}
main().catch(e => {
  console.error(e);
  process.exit(1);
});
