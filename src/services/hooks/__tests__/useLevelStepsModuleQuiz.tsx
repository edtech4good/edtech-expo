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

const api = {
  fetchLevelSteps: async () => ({ ok: true, data: { data: world.answer } }),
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
    world.state = stateAfter(
      { steps: first },
      { local: { userId: 'u1', activityId: 'L1', status: 'done', bestPercentage: 100 } },
      { steps: serverAnswer({ status: 'inProgress', attempts: 2, best_percentage: 70, question_count: 4 }) },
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
  });

  console.log(`\nuseLevelStepsModuleQuiz: ${passed} checks passed`);
  process.exit(0);
}
main().catch(e => {
  console.error(e);
  process.exit(1);
});
