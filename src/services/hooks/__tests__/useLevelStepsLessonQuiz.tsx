/**
 * `useLevelSteps().lessonQuizUnsyncedFor`: the module screen's amber "saved,
 * not sent" badge on a lesson row whose lesson quiz is done on this device
 * with its result still in the offline queue. A queued lesson quiz result is
 * keyed by the lessonquizid, so the lesson is matched through the quiz ids of
 * its cached structure.
 *
 * Runs the REAL hook over the real slices' reducers and selectors, with the
 * API and the focus hook stood in for.
 *
 * Plain script run by `tsx` (package.json `test:offlinepolish`). Exits
 * non-zero on the first failed check.
 */
import Module from 'node:module';
import assert from 'node:assert/strict';
import React from 'react';

const h = React.createElement;

const world: { state: any; profile: { schooluserid: string } | null } = {
  state: null,
  profile: { schooluserid: 'u1' },
};

// eslint-disable-next-line import/first
import { activityProgressSlice, ActivityProgressActions, getActivityProgressByUser } from '../../../redux/slices/ActivityProgressSlice';
// eslint-disable-next-line import/first
import { levelStepsSlice, LevelStepsActions, getLevelStepsStructure } from '../../../redux/slices/LevelStepsSlice';
// eslint-disable-next-line import/first
import { pendingResultSlice, getPendingResults, PendingResultActions } from '../../../redux/slices/PendingResultSlice';

const extra: Record<string, unknown> = {
  '../api/ApiContext': { __esModule: true, useApi: () => ({ fetchLevelSteps: async () => ({ ok: false }) }) },
  'expo-router': { __esModule: true, useFocusEffect: () => undefined },
  '@/redux': {
    __esModule: true,
    useAppSelector: (select: (s: unknown) => unknown) => select(world.state),
    useAppDispatch: () => (action: any) => action,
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
function check(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`ok  ${name}`);
  } catch (e) {
    console.error(`FAIL ${name}`);
    throw e;
  }
}

// Two lessons; the first has two quizzes (the data model allows several), the second one.
const answer = {
  levelid: 'L1',
  pass_percentage: 80,
  levelquiz: null,
  lessons: [
    {
      lessonid: 'ls1',
      lessonorder: 1,
      learnings: [],
      practices: [],
      quizzes: [
        { lessonquizid: 'q1a', status: 'todo', attempts: 0, best_percentage: null },
        { lessonquizid: 'q1b', status: 'todo', attempts: 0, best_percentage: null },
      ],
    },
    {
      lessonid: 'ls2',
      lessonorder: 2,
      learnings: [],
      practices: [],
      quizzes: [{ lessonquizid: 'q2', status: 'todo', attempts: 0, best_percentage: null }],
    },
  ],
};

type Step = { local?: any; queued?: any; dequeue?: string };
function stateAfter(...steps: Step[]) {
  let levelSteps = levelStepsSlice.reducer(undefined, { type: '@@init' });
  let activityProgress = activityProgressSlice.reducer(undefined, { type: '@@init' });
  let pendingResult = pendingResultSlice.reducer(undefined, { type: '@@init' });
  levelSteps = levelStepsSlice.reducer(levelSteps, LevelStepsActions.cacheLevelSteps(answer as any));
  activityProgress = activityProgressSlice.reducer(
    activityProgress,
    ActivityProgressActions.mergeServerLevel({ userId: 'u1', response: answer as any }),
  );
  for (const s of steps) {
    if (s.local) activityProgress = activityProgressSlice.reducer(activityProgress, ActivityProgressActions.markLocal(s.local));
    if (s.queued) pendingResult = pendingResultSlice.reducer(pendingResult, PendingResultActions.enqueueResult(s.queued));
    if (s.dequeue) pendingResult = pendingResultSlice.reducer(pendingResult, PendingResultActions.dequeueResult(s.dequeue));
  }
  return { levelSteps, activityProgress, pendingResult };
}

function badges() {
  const box: { current: any } = { current: null };
  const Probe = () => {
    box.current = useLevelSteps('L1');
    return null;
  };
  let r!: TestRenderer.ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(h(Probe));
  });
  const value = box.current;
  act(() => r.unmount());
  return { ls1: value.lessonQuizUnsyncedFor('ls1'), ls2: value.lessonQuizUnsyncedFor('ls2'), unknown: value.lessonQuizUnsyncedFor('nope') };
}

const done = (activityId: string) => ({ userId: 'u1', activityId, status: 'done', bestPercentage: 90 });
const queued = (quizId: string, ownerId = 'u1', kind = 'quiz', id = `p-${quizId}`) => ({
  id,
  kind,
  lessonId: quizId,
  payload: { starttime: 1, result: [] },
  queuedAt: 1,
  attempts: 0,
  ownerId,
});

world.profile = { schooluserid: 'u1' };

check('a lesson quiz done with its result queued: that lesson, and only it, is unsynced', () => {
  world.state = stateAfter({ local: done('q1a'), queued: queued('q1a') });
  assert.deepEqual(badges(), { ls1: true, ls2: false, unknown: false });
});

check('the other lesson\'s quiz queued: only the other lesson', () => {
  world.state = stateAfter({ local: done('q2'), queued: queued('q2') });
  assert.deepEqual(badges(), { ls1: false, ls2: true, unknown: false });
});

check('a lesson with two quizzes: either one queued marks the lesson', () => {
  world.state = stateAfter({ local: done('q1b'), queued: queued('q1b') });
  assert.equal(badges().ls1, true);
});

check('gone once the result leaves the queue (it syncs)', () => {
  world.state = stateAfter({ local: done('q1a'), queued: queued('q1a') });
  assert.equal(badges().ls1, true);
  world.state = stateAfter({ local: done('q1a'), queued: queued('q1a') }, { dequeue: 'p-q1a' });
  assert.equal(badges().ls1, false);
});

check('done and nothing queued: no badge', () => {
  world.state = stateAfter({ local: done('q1a') });
  assert.equal(badges().ls1, false);
});

check('a failed attempt (not done) with its result queued: no badge', () => {
  world.state = stateAfter({ local: { userId: 'u1', activityId: 'q1a', status: 'inProgress', bestPercentage: 30 }, queued: queued('q1a') });
  assert.equal(badges().ls1, false);
});

check('a result queued for another learner: no badge', () => {
  world.state = stateAfter({ local: done('q1a'), queued: queued('q1a', 'u2') });
  assert.equal(badges().ls1, false);
});

check('only a lesson quiz result counts: a practice, video or module quiz queued under the same id adds nothing', () => {
  for (const kind of ['practice', 'learning', 'levelquiz']) {
    world.state = stateAfter({ local: done('q1a'), queued: queued('q1a', 'u1', kind) });
    assert.equal(badges().ls1, false, kind);
  }
});

check('no structure cached yet (first open, offline): no badge, no crash', () => {
  world.state = {
    levelSteps: levelStepsSlice.reducer(undefined, { type: '@@init' }),
    activityProgress: activityProgressSlice.reducer(undefined, { type: '@@init' }),
    pendingResult: pendingResultSlice.reducer(undefined, { type: '@@init' }),
  };
  assert.deepEqual(badges(), { ls1: false, ls2: false, unknown: false });
});

console.log(`\nuseLevelStepsLessonQuiz: ${passed} checks passed`);
process.exit(0);
