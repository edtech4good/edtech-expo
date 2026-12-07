/**
 * Offline pending-results queue rules — coalescing of video (learning)
 * progress, and the flush's retry/poison/owner decisions.
 *
 * Plain script run by `tsx` (package.json `test:queue`) — NOT jest, same
 * style as src/themes/__tests__/themeParity.ts. It imports only the pure
 * rules module plus the redux slice (redux toolkit, no react-native), so it
 * runs in plain node. Exits non-zero on the first failed check.
 */
import assert from 'node:assert/strict';
import type { LevelQuizResult, VideoProgressPayload } from '@/models';
import {
  buildLearningProgressItem,
  classifyFlushError,
  coalesceLearningProgress,
  enqueuePendingItem,
  isFlushableBy,
  MIN_POISON_AGE_MS,
  reconnectFlushAction,
  sendPendingItem,
  shouldDropPoison,
  type PendingResultApi,
  type PendingResultItem,
} from '../pendingResultsQueue';
import {
  pendingResultSlice,
  PendingResultActions,
} from '../../redux/slices/PendingResultSlice';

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

// Checks that await (the flush's routing); all are awaited before the summary.
const asyncChecks: Promise<void>[] = [];
function checkAsync(name: string, fn: () => Promise<void>) {
  asyncChecks.push(
    fn().then(
      () => {
        passed += 1;
      },
      e => {
        console.error(`FAIL ${name}`);
        throw e;
      },
    ),
  );
}

const DAY = 24 * 60 * 60 * 1000;
const T0 = Date.UTC(2026, 8, 20, 3, 0, 0);

const progress = (
  time: number,
  ended: boolean,
  date: number,
  content_length = 60000,
): VideoProgressPayload => ({ time, ended, date, content_length });

const learning = (
  id: string,
  lessonId: string,
  payload: VideoProgressPayload,
  ownerId: string | null = 'u1',
  queuedAt = payload.date,
): PendingResultItem => ({
  id,
  kind: 'learning',
  lessonId,
  payload,
  queuedAt,
  attempts: 0,
  ownerId,
});

const practice = (id: string, lessonId: string, ownerId = 'u1'): PendingResultItem => ({
  id,
  kind: 'practice',
  lessonId,
  payload: { lessonpracticeid: lessonId } as any,
  queuedAt: T0,
  attempts: 0,
  ownerId,
});

// ---- coalesceLearningProgress ------------------------------------------

check('coalesce keeps the max time and any(ended)', () => {
  const m = coalesceLearningProgress(
    progress(58000, true, T0),
    progress(12000, false, T0 + 1000),
  );
  assert.equal(m.time, 58000);
  assert.equal(m.ended, true);
  assert.equal(m.content_length, 60000);
});

check('coalesce: ended in the NEWER report still wins', () => {
  const m = coalesceLearningProgress(
    progress(30000, false, T0),
    progress(59000, true, T0 + 1000),
  );
  assert.equal(m.ended, true);
  assert.equal(m.time, 59000);
  assert.equal(m.date, T0 + 1000);
});

check('coalesce date: earliest ENDED report (when the completion was earned)', () => {
  const m = coalesceLearningProgress(
    progress(59000, true, T0),
    progress(20000, false, T0 + DAY),
  );
  assert.equal(m.date, T0, 'rewatch next day must not move the completion day');
  const both = coalesceLearningProgress(
    progress(59000, true, T0 + DAY),
    progress(59500, true, T0),
  );
  assert.equal(both.date, T0);
});

check('coalesce date: latest watch when nothing ended', () => {
  const m = coalesceLearningProgress(
    progress(10000, false, T0 + 5000),
    progress(20000, false, T0),
  );
  assert.equal(m.date, T0 + 5000);
});

check('coalesce: media-less completion (0, true, 0) with itself stays (0, true, 0)', () => {
  const m = coalesceLearningProgress(progress(0, true, T0, 0), progress(0, true, T0 + 1, 0));
  assert.deepEqual(m, { time: 0, ended: true, content_length: 0, date: T0 });
});

// ---- enqueuePendingItem ------------------------------------------------

check('two reports for the same learning+owner collapse to one, in place', () => {
  let q: PendingResultItem[] = [];
  q = enqueuePendingItem(q, learning('a', 'L1', progress(59000, true, T0), 'u1', T0));
  q = enqueuePendingItem(q, practice('p', 'P1'));
  q = enqueuePendingItem(q, learning('b', 'L1', progress(20000, false, T0 + 1000), 'u1', T0 + 1000));
  assert.equal(q.length, 2);
  assert.equal(q[0].kind, 'learning', 'merged entry keeps its queue position');
  assert.equal(q[0].id, 'b', 'merged entry takes the new id (in-flight POST cannot dequeue it)');
  assert.equal(q[0].queuedAt, T0, 'poison age counts from the first report');
  assert.deepEqual(q[0].payload, progress(59000, true, T0));
  assert.equal(q[1].id, 'p');
});

check('different owners or different learnings are NOT coalesced', () => {
  let q: PendingResultItem[] = [];
  q = enqueuePendingItem(q, learning('a', 'L1', progress(1000, false, T0), 'u1'));
  q = enqueuePendingItem(q, learning('b', 'L1', progress(2000, false, T0), 'u2'));
  q = enqueuePendingItem(q, learning('c', 'L2', progress(3000, false, T0), 'u1'));
  assert.equal(q.length, 3);
});

check('practice/quiz results always append (each attempt is its own result)', () => {
  let q: PendingResultItem[] = [];
  q = enqueuePendingItem(q, practice('p1', 'P1'));
  q = enqueuePendingItem(q, practice('p2', 'P1'));
  assert.equal(q.length, 2);
});

// ---- the redux slice (what actually persists) --------------------------

check('slice: a rehydrated pre-learning queue keeps working and coalesces learnings', () => {
  const reducer = pendingResultSlice.reducer;
  // Shape persisted by builds before kind 'learning' existed.
  let state = { items: [practice('old-1', 'P1'), { ...practice('old-2', 'Q1'), kind: 'quiz' as const }] };
  state = reducer(state, PendingResultActions.enqueueResult(learning('a', 'L1', progress(59000, true, T0))));
  state = reducer(state, PendingResultActions.enqueueResult(learning('b', 'L1', progress(5000, false, T0 + 1))));
  assert.deepEqual(state.items.map(i => i.id), ['old-1', 'old-2', 'b']);
  assert.equal((state.items[2].payload as VideoProgressPayload).ended, true);
  state = reducer(state, PendingResultActions.dequeueResult('a'));
  assert.equal(state.items.length, 3, 'dequeue by the pre-merge id is a no-op');
  state = reducer(state, PendingResultActions.dequeueResult('b'));
  assert.deepEqual(state.items.map(i => i.id), ['old-1', 'old-2']);
});

// ---- flush decisions ---------------------------------------------------

check('offline / timeout / 5xx / 401 / 408 / 429 stop the flush and keep the item', () => {
  const offline = Object.assign(new Error('Cannot reach API'), {
    status: null,
    problem: 'NETWORK_ERROR',
  });
  assert.equal(classifyFlushError(offline), 'stop');
  assert.equal(classifyFlushError({ status: undefined, problem: 'TIMEOUT_ERROR' }), 'stop');
  for (const status of [500, 502, 401, 408, 429]) {
    assert.equal(classifyFlushError({ status }), 'stop', `status ${status}`);
  }
});

check('other 4xx (e.g. deleted learning) are poison: skipped, not blocking', () => {
  for (const status of [400, 403, 404, 422]) {
    assert.equal(classifyFlushError({ status }), 'poison', `status ${status}`);
  }
});

check('a learning 400 (e.g. rpi-api-wrapped DB error) is poison: skipped, retried, never blocks', () => {
  // updatelearningprogress wraps in-transaction DB errors as a 400. As
  // poison the item is kept and retried on every flush (dropped only after
  // 10 attempts AND 24 h); 'stop' would block practice/quiz results behind it.
  assert.equal(
    classifyFlushError({ status: 400, serverMessage: 'Lock wait timeout exceeded' }),
    'poison',
  );
});

check('no owner, no queue item: learning progress is never queued ownerless', () => {
  const base = {
    id: 'x',
    lessonLearningId: 'L1',
    payload: progress(5000, false, T0),
    now: T0 + 1,
  };
  assert.equal(buildLearningProgressItem({ ...base, ownerId: null }), null);
  assert.equal(buildLearningProgressItem({ ...base, ownerId: undefined }), null);
  assert.equal(buildLearningProgressItem({ ...base, ownerId: '' }), null);
  assert.deepEqual(buildLearningProgressItem({ ...base, ownerId: 'u1' }), {
    id: 'x',
    kind: 'learning',
    lessonId: 'L1',
    payload: base.payload,
    queuedAt: T0 + 1,
    attempts: 0,
    ownerId: 'u1',
  });
});

check('poison is dropped only after 10 attempts AND 24 h', () => {
  const now = T0 + MIN_POISON_AGE_MS + 1;
  assert.equal(shouldDropPoison(10, T0, now), true);
  assert.equal(shouldDropPoison(9, T0, now), false);
  assert.equal(shouldDropPoison(50, T0, T0 + MIN_POISON_AGE_MS - 1), false);
});

check('flush sends own and legacy (null-owner) items only', () => {
  assert.equal(isFlushableBy(learning('a', 'L1', progress(1, false, T0), 'u1'), 'u1'), true);
  assert.equal(isFlushableBy(learning('a', 'L1', progress(1, false, T0), null), 'u1'), true);
  assert.equal(isFlushableBy(learning('a', 'L1', progress(1, false, T0), 'u2'), 'u1'), false);
});

// --- Reconnect flush (app/(app)/_layout.tsx) -----------------------------
// Replays timestamped connectivity reports through reconnectFlushAction the
// way the layout effect applies it (one debounced timer), and returns the
// times at which a flush fired. `queued` sets the queue length from then on.
// A flush empties the queue only if the network is really up when it runs
// (`networkUp`, default: the last report said so) — offline it stops and
// keeps everything (classifyFlushError -> 'stop').
type Report =
  | { t: number; isConnected: boolean | null }
  | { t: number; queued: number };
const RECONNECT_DELAY = 2000;
function flushTimes(
  reports: Report[],
  networkUp?: (t: number) => boolean,
): number[] {
  let timerAt: number | undefined;
  let queued = 0;
  let lastSaidOnline = true;
  const fired: number[] = [];
  const fire = (t: number) => {
    fired.push(t);
    if (networkUp ? networkUp(t) : lastSaidOnline) queued = 0;
  };
  for (const r of reports) {
    if (timerAt !== undefined && timerAt <= r.t) {
      fire(timerAt);
      timerAt = undefined;
    }
    if ('queued' in r) {
      queued = r.queued;
      continue;
    }
    lastSaidOnline = r.isConnected !== false;
    const action = reconnectFlushAction({
      isConnected: r.isConnected,
      flushScheduled: timerAt !== undefined,
      hasPendingItems: queued > 0,
    });
    if (action === 'cancel') timerAt = undefined;
    if (action === 'schedule') timerAt = r.t + RECONNECT_DELAY;
  }
  if (timerAt !== undefined) fire(timerAt);
  return fired;
}

// The sequence observed on web (Chromium, Playwright setOffline) on
// 25 Sep 2026, ms from mount. netinfo never sees the window go offline, and
// its reachability probe failing offline re-emits its stale
// isConnected: true (State._handleInternetReachabilityUpdate).
const MOUNT: Report[] = [
  { t: 0, isConnected: true }, // netinfo initial delivery
  { t: 40, isConnected: true }, // netinfo reachability -> true
];
const WENT_OFFLINE = 1570; // window 'offline'
const STALE_NETINFO = 5030; // netinfo: isConnected true, reachable false
const BACK_ONLINE = 8680; // window 'online'
const NETINFO_REACHABLE = 10050; // netinfo: isConnected true, reachable true
const webNetworkUp = (t: number) => t < WENT_OFFLINE || t >= BACK_ONLINE;
const flushedAfterReconnect = (times: number[]) =>
  times.some(t => t >= BACK_ONLINE);

check('web: stale netinfo "connected" while offline does not mask the real reconnect (queued after the stale event, as observed)', () => {
  const times = flushTimes([
    ...MOUNT,
    { t: WENT_OFFLINE, isConnected: false },
    { t: STALE_NETINFO, isConnected: true },
    { t: 7600, queued: 1 }, // video report queued, its POST failed offline
    { t: BACK_ONLINE, isConnected: true },
    { t: NETINFO_REACHABLE, isConnected: true },
    { t: 60000, isConnected: true },
  ], webNetworkUp);
  assert.ok(flushedAfterReconnect(times), `flushes at ${times}`);
});

check('web: an item queued before the stale event still flushes after the real reconnect', () => {
  const times = flushTimes([
    ...MOUNT,
    { t: WENT_OFFLINE, isConnected: false },
    { t: 3000, queued: 1 },
    { t: STALE_NETINFO, isConnected: true }, // schedules a flush that runs offline and stops
    { t: BACK_ONLINE, isConnected: true },
    { t: NETINFO_REACHABLE, isConnected: true },
    { t: 60000, isConnected: true },
  ], webNetworkUp);
  assert.ok(flushedAfterReconnect(times), `flushes at ${times}`);
});

check('reconnect: going offline cancels a pending flush; duplicate online reports neither cancel nor restart it', () => {
  const times = flushTimes([
    { t: 0, queued: 1 },
    { t: 100, isConnected: false },
    { t: 1000, isConnected: true }, // flap up...
    { t: 1500, isConnected: false }, // ...and down before the 2 s settle
    { t: 5000, isConnected: true }, // window 'online'
    { t: 5100, isConnected: true }, // netinfo reports the same reconnect
    { t: 6500, isConnected: true }, // and again (reachability)
    { t: 60000, isConnected: true },
  ]);
  assert.deepEqual(times, [7000]);
});

check('reconnect: nothing queued -> no flush; unknown (null) counts as online', () => {
  assert.deepEqual(
    flushTimes([
      { t: 0, isConnected: false },
      { t: 1000, isConnected: true },
      { t: 60000, isConnected: true },
    ]),
    [],
  );
  assert.deepEqual(
    flushTimes([
      { t: 0, queued: 2 },
      { t: 10, isConnected: false },
      { t: 1000, isConnected: null },
      { t: 60000, isConnected: true },
    ]),
    [3000],
  );
});

// ---- module (level) quiz results ---------------------------------------

const KM_LEVEL = 'ម៉ូឌុល-ឆ្លាត-០១'; // an invented module id with Khmer in it
const levelQuizPayload = (levelId: string): LevelQuizResult => ({
  starttime: T0,
  endtime: T0 + 60000,
  result: [
    {
      iscorrect: true,
      levelid: levelId,
      levelquizquestionid: 'lqq-1',
      questionid: 'q-1',
      answer: { v: 1, type: 'choice', selected: ['a'] },
    },
  ],
});
const levelQuiz = (id: string, levelId: string, ownerId: string | null = 'u1'): PendingResultItem => ({
  id,
  kind: 'levelquiz',
  lessonId: levelId,
  payload: levelQuizPayload(levelId),
  queuedAt: T0,
  attempts: 0,
  ownerId,
});

/** A fake API that records which route each call went to. */
function fakeApi(fail?: { status?: number }) {
  const calls: Array<[string, string, unknown]> = [];
  const rec = (route: string) => async (id: string, payload: unknown) => {
    calls.push([route, id, payload]);
    if (fail) throw Object.assign(new Error('failed'), fail);
  };
  const api: PendingResultApi = {
    savePracticeResult: rec('practice'),
    saveVideoProgress: rec('learning'),
    saveQuizResult: rec('quiz'),
    saveLevelQuizResult: rec('levelquiz'),
  };
  return { api, calls };
}

check('levelquiz: each attempt appends (never coalesced), kind and level id kept', () => {
  let q: PendingResultItem[] = [];
  q = enqueuePendingItem(q, levelQuiz('a', 'L1'));
  q = enqueuePendingItem(q, levelQuiz('b', 'L1'));
  q = enqueuePendingItem(q, levelQuiz('c', KM_LEVEL));
  assert.deepEqual(q.map(i => i.id), ['a', 'b', 'c']);
  assert.ok(q.every(i => i.kind === 'levelquiz'));
  assert.equal(q[2].lessonId, KM_LEVEL);
});

checkAsync('levelquiz: the flush posts it to the level route, the others to theirs', async () => {
  const { api, calls } = fakeApi();
  await sendPendingItem(api, levelQuiz('a', KM_LEVEL));
  await sendPendingItem(api, { ...practice('p', 'P1') });
  await sendPendingItem(api, { ...practice('q', 'Q1'), kind: 'quiz' });
  await sendPendingItem(api, learning('l', 'LL1', progress(1000, true, T0)));
  assert.deepEqual(
    calls.map(c => [c[0], c[1]]),
    [
      ['levelquiz', KM_LEVEL],
      ['practice', 'P1'],
      ['quiz', 'Q1'],
      ['learning', 'LL1'],
    ],
  );
  assert.deepEqual(calls[0][2], levelQuizPayload(KM_LEVEL), 'the payload goes out untouched');
});

checkAsync('levelquiz: a 4xx from the level route is poison, a 5xx or no answer stops the flush', async () => {
  for (const [fail, expected] of [
    [{ status: 400 }, 'poison'],
    [{ status: 404 }, 'poison'],
    [{ status: 500 }, 'stop'],
    [{ status: 401 }, 'stop'],
    [{ status: undefined }, 'stop'],
  ] as const) {
    const { api } = fakeApi(fail);
    let thrown: unknown;
    try {
      await sendPendingItem(api, levelQuiz('a', 'L1'));
    } catch (e) {
      thrown = e;
    }
    assert.ok(thrown, 'the failure reaches the flush');
    assert.equal(classifyFlushError(thrown), expected, JSON.stringify(fail));
  }
});

check('levelquiz: the queue keeps kind and payload through persistence, next to older kinds', () => {
  const reducer = pendingResultSlice.reducer;
  let state = { items: [practice('old-1', 'P1')] };
  state = reducer(state, PendingResultActions.enqueueResult(levelQuiz('a', KM_LEVEL)));
  // What redux-persist does: write as JSON, read it back.
  const rehydrated = JSON.parse(JSON.stringify(state)) as typeof state;
  assert.deepEqual(rehydrated.items.map(i => i.kind), ['practice', 'levelquiz']);
  assert.deepEqual(rehydrated.items[1].payload, levelQuizPayload(KM_LEVEL));
  assert.equal(rehydrated.items[1].lessonId, KM_LEVEL);
  const after = reducer(rehydrated, PendingResultActions.dequeueResult('a'));
  assert.deepEqual(after.items.map(i => i.id), ['old-1']);
});

check('levelquiz: only its owner (or a legacy null owner) flushes it', () => {
  assert.equal(isFlushableBy(levelQuiz('a', 'L1', 'u1'), 'u1'), true);
  assert.equal(isFlushableBy(levelQuiz('a', 'L1', 'u1'), 'u2'), false);
  assert.equal(isFlushableBy(levelQuiz('a', 'L1', null), 'u2'), true);
});

Promise.all(asyncChecks).then(
  () => console.log(`pendingResultsQueue: ${passed} checks passed`),
  e => {
    console.error(e);
    process.exit(1);
  },
);
