/**
 * The quiz hook with no connection, for both kinds of quiz (a lesson quiz and
 * a module quiz). Runs the REAL useQuiz and the REAL quiz cache slice, with
 * the API, the connectivity signal and the queue stood in for.
 *
 * Proves: every successful fetch writes the cache; offline with a copy uses
 * it without a request; offline with none says the quiz needs a connection
 * (no request, no thrown error); a failed fetch with a copy uses the copy and
 * without one says so; a quiz the server no longer has drops the copy and is
 * not offered; the language overlay works from the copy and follows a switch.
 *
 * Plain script run by `tsx` (package.json `test:offlinequiz`). Exits non-zero
 * on the first failed check.
 */
import Module from 'node:module';
import assert from 'node:assert/strict';
import React from 'react';

const h = React.createElement;

const world = {
  language: 'en',
  offline: false,
  calls: [] as string[],
  // What the API does next: rows, or an error to throw.
  levelAnswer: undefined as any,
  lessonAnswer: undefined as any,
  fail: null as null | { problem?: string; status?: number },
  /** A request that hangs until the test answers it. */
  hold: false,
  pending: null as null | { resolve: (v: unknown) => void; reject: (e: unknown) => void },
  /** Every request still hanging, oldest first. */
  pendings: [] as Array<{ resolve: (v: unknown) => void; reject: (e: unknown) => void }>,
  state: {} as any,
};
const throwApi = () => {
  const e: any = new Error('x');
  e.problem = world.fail!.problem;
  e.status = world.fail!.status;
  throw e;
};
const hang = () =>
  new Promise((resolve, reject) => {
    world.pending = { resolve, reject };
    world.pendings.push(world.pending);
  });
const api = {
  fetchLevelQuiz: async (id: string) => {
    world.calls.push(`level:${id}`);
    if (world.hold) return hang();
    if (world.fail) throwApi();
    return { ok: true, data: world.levelAnswer };
  },
  fetchQuiz: async (id: string) => {
    world.calls.push(`lesson:${id}`);
    if (world.hold) return hang();
    if (world.fail) throwApi();
    return { ok: true, data: world.lessonAnswer };
  },
};
// eslint-disable-next-line import/first
import { quizCacheSlice, QuizCacheActions } from '../../../redux/slices/QuizCacheSlice';
// eslint-disable-next-line import/first
import { quizTiming } from '../../../services/quizFetch';

const extra: Record<string, unknown> = {
  '../api/ApiContext': { __esModule: true, useApi: () => api },
  '../pendingResults': { __esModule: true, submitResult: async () => ({ synced: true }) },
  '../awards': { __esModule: true, refreshAwardsAfterResult: () => undefined },
  './hooks/useDesign': { __esModule: true, default: () => ({ design: 'corporate' }) },
  './useConnectivity': { __esModule: true, default: () => ({ isOffline: world.offline }) },
  '@/redux': {
    __esModule: true,
    useAppSelector: (select: (s: unknown) => unknown) => select(world.state),
    useAppDispatch: () => (action: any) => {
      world.state = { ...world.state, quizCache: quizCacheSlice.reducer(world.state.quizCache, action) };
    },
  },
  '@/redux/slices': { __esModule: true, getSelectedLanguage: () => world.language },
};
const anyModule = Module as any;
const load = anyModule._load;
anyModule._load = function (request: string, ...rest: unknown[]) {
  if (request in extra) return extra[request];
  return load.call(this, request, ...rest);
};

// eslint-disable-next-line import/first
import TestRenderer, { act } from 'react-test-renderer';
// eslint-disable-next-line import/first
import { choiceQuestion, CHOICE_KM } from '../../../transforms/__tests__/contentFixtures';

const useQuiz = require('../useQuiz').default;

// A fetch that never settles must fail the run, not end it quietly.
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

function mount(quizId: string, kind: 'lesson' | 'level') {
  const box: { current: any } = { current: null };
  const Probe = () => {
    box.current = useQuiz(quizId, kind);
    return null;
  };
  let r!: TestRenderer.ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(h(Probe));
  });
  return { box, rerender: () => act(() => r.update(h(Probe))), unmount: () => act(() => r.unmount()) };
}

const levelRow = (n: number, question: unknown = choiceQuestion()) => ({
  levelid: 'L1',
  levelquizquestionid: `lqq${n}`,
  levelquizquestionorder: n,
  questionid: `q${n}`,
  question,
});
const lessonRow = (n: number, question: unknown = choiceQuestion()) => ({
  lessonquizid: 'LQ1',
  lessonquizquestionid: `lessonqq${n}`,
  lessonquizquestionorder: n,
  questionid: `q${n}`,
  question,
});

const KINDS = [
  { kind: 'level' as const, id: 'L1', key: 'level:L1', orderField: 'levelquizquestionid' },
  { kind: 'lesson' as const, id: 'LQ1', key: 'lesson:LQ1', orderField: 'lessonquizquestionid' },
];
const reset = () => {
  world.language = 'en';
  world.offline = false;
  world.calls = [];
  world.fail = null;
  world.hold = false;
  world.pending = null;
  world.pendings = [];
  quizTiming.copyRaceMs = 5000;
  world.state = { quizCache: quizCacheSlice.reducer(undefined, { type: '@@init' }) };
  world.levelAnswer = { data: { levelquizquestions: [levelRow(2), levelRow(1)] } };
  world.lessonAnswer = { data: [lessonRow(2), lessonRow(1)] };
};
const cachedLen = (key: string) => (world.state.quizCache.byKey[key] ?? []).length;
const fetchOnce = async (box: any) => {
  await act(async () => {
    await box.current.fetch();
  });
};
// A cache holding one quiz, built by the real reducer (as a persisted one would be).
const kept = (kind: 'lesson' | 'level', id: string, rows: any[]) =>
  quizCacheSlice.reducer(undefined, QuizCacheActions.cacheQuiz({ kind, id, rows }));
const prime = (k: (typeof KINDS)[number]) => {
  // A copy from an earlier online visit: one question the server answers differently now.
  const rows = k.kind === 'level' ? [levelRow(7)] : [lessonRow(7)];
  world.state = { quizCache: kept(k.kind, k.id, rows) };
};

async function main() {
  for (const k of KINDS) {
    await check(`${k.kind}: online, the fetched rows are shown and written to the cache`, async () => {
      reset();
      const { box, unmount } = mount(k.id, k.kind);
      await fetchOnce(box);
      assert.deepEqual(world.calls, [k.key]);
      assert.equal(box.current.status, 'ready');
      assert.equal(box.current.questions.length, 2);
      assert.equal(cachedLen(k.key), 2, 'cache written');
      assert.equal(box.current.isFetching, false);
      unmount();
    });

    await check(`${k.kind}: online refreshes an older copy with the new rows`, async () => {
      reset();
      prime(k);
      const { box, unmount } = mount(k.id, k.kind);
      await fetchOnce(box);
      assert.equal(box.current.questions.length, 2, 'the server answer, not the old copy');
      assert.equal(cachedLen(k.key), 2);
      unmount();
    });

    await check(`${k.kind}: offline with a copy shows the copy and makes no request`, async () => {
      reset();
      prime(k);
      world.offline = true;
      const { box, unmount } = mount(k.id, k.kind);
      await fetchOnce(box);
      assert.deepEqual(world.calls, []);
      assert.equal(box.current.status, 'ready');
      assert.deepEqual(box.current.questions.map((q: any) => q[k.orderField]), [k.kind === 'level' ? 'lqq7' : 'lessonqq7']);
      unmount();
    });

    await check(`${k.kind}: offline with no copy says the quiz needs a connection, with no request and no error`, async () => {
      reset();
      world.offline = true;
      const { box, unmount } = mount(k.id, k.kind);
      await fetchOnce(box);
      assert.deepEqual(world.calls, []);
      assert.equal(box.current.status, 'needsConnection');
      assert.deepEqual(box.current.questions, []);
      assert.equal(box.current.isFetching, false);
      unmount();
    });

    await check(`${k.kind}: the fetch fails (no network) with a copy: the copy is shown`, async () => {
      reset();
      prime(k);
      world.fail = { problem: 'NETWORK_ERROR' };
      const { box, unmount } = mount(k.id, k.kind);
      await fetchOnce(box);
      assert.deepEqual(world.calls, [k.key], 'it did try');
      assert.equal(box.current.status, 'ready');
      assert.equal(box.current.questions.length, 1);
      unmount();
    });

    await check(`${k.kind}: the fetch fails with a server error and a copy: the copy is shown`, async () => {
      reset();
      prime(k);
      world.fail = { problem: 'SERVER_ERROR', status: 500 };
      const { box, unmount } = mount(k.id, k.kind);
      await fetchOnce(box);
      assert.equal(box.current.status, 'ready');
      assert.equal(box.current.questions.length, 1);
      unmount();
    });

    await check(`${k.kind}: the fetch fails with no copy: needs a connection, and the hook does not throw`, async () => {
      reset();
      world.fail = { problem: 'TIMEOUT_ERROR' };
      const { box, unmount } = mount(k.id, k.kind);
      await fetchOnce(box);
      assert.equal(box.current.status, 'needsConnection');
      assert.deepEqual(box.current.questions, []);
      assert.equal(box.current.isFetching, false);
      unmount();
    });

    await check(`${k.kind}: a server error with no copy is "unavailable", not "needs a connection"`, async () => {
      reset();
      world.fail = { problem: 'SERVER_ERROR', status: 500 };
      const { box, unmount } = mount(k.id, k.kind);
      await fetchOnce(box);
      assert.equal(box.current.status, 'unavailable');
      unmount();
    });

    await check(`${k.kind}: the server no longer has it (404): the copy is dropped and nothing is offered`, async () => {
      reset();
      prime(k);
      world.fail = { problem: 'CLIENT_ERROR', status: 404 };
      const { box, unmount } = mount(k.id, k.kind);
      await fetchOnce(box);
      assert.equal(box.current.status, 'unavailable');
      assert.deepEqual(box.current.questions, []);
      assert.equal(cachedLen(k.key), 0, 'the old copy is gone');
      unmount();
    });

    await check(`${k.kind}: an answer with no questions is "unavailable" and drops the copy`, async () => {
      reset();
      prime(k);
      world.levelAnswer = undefined;
      world.lessonAnswer = { data: [] };
      const { box, unmount } = mount(k.id, k.kind);
      await fetchOnce(box);
      assert.equal(box.current.status, 'unavailable');
      assert.equal(cachedLen(k.key), 0);
      unmount();
    });

    await check(`${k.kind}: offline, the copy is read in the learner language and follows a language switch`, async () => {
      reset();
      const q = choiceQuestion(1, CHOICE_KM);
      world.state = { quizCache: kept(k.kind, k.id, [k.kind === 'level' ? levelRow(1, q) : lessonRow(1, q)]) };
      world.offline = true;
      world.language = 'km';
      const { box, rerender, unmount } = mount(k.id, k.kind);
      await fetchOnce(box);
      const heading = () => box.current.questions[0].question.questionobject.questionheading.headingtext;
      assert.equal(heading(), CHOICE_KM.headingtext, 'Khmer');
      world.language = 'en';
      rerender();
      assert.equal(heading(), 'Larger', 'English after the switch, no fetch');
      assert.deepEqual(world.calls, []);
      unmount();
    });
  }

  const sleep = (ms: number) => act(async () => { await new Promise(r => setTimeout(r, ms)); });
  /** Lets everything that is ready run, without waiting on the clock. */
  const settle = () => act(async () => { for (let i = 0; i < 5; i++) await new Promise(r => setImmediate(r)); });
  const answerOf = (k: (typeof KINDS)[number], n: number) =>
    k.kind === 'level' ? { data: { data: { levelquizquestions: [levelRow(n)] } } } : { data: { data: [lessonRow(n)] } };
  const ids = (box: any, k: (typeof KINDS)[number]) => box.current.questions.map((q: any) => q[k.orderField]);

  for (const k of KINDS) {
    const keptId = k.kind === 'level' ? 'lqq7' : 'lessonqq7';
    const late = k.kind === 'level' ? 'lqq9' : 'lessonqq9';

    await check(`${k.kind}: connectivity is learnt after the first render: the first render's fetch still takes the offline branch`, async () => {
      reset();
      prime(k);
      const { box, rerender, unmount } = mount(k.id, k.kind); // starts online
      const fromFirstRender = box.current.fetch;
      world.offline = true; // NetInfo answers after the effect has captured the closure
      rerender();
      await act(async () => {
        await fromFirstRender();
      });
      assert.deepEqual(world.calls, [], 'no request');
      assert.deepEqual(ids(box, k), [keptId]);
      assert.equal(box.current.status, 'ready');
      unmount();
    });

    await check(`${k.kind}: the same with nothing kept: needs a connection, no request`, async () => {
      reset();
      const { box, rerender, unmount } = mount(k.id, k.kind);
      const fromFirstRender = box.current.fetch;
      world.offline = true;
      rerender();
      await act(async () => {
        await fromFirstRender();
      });
      assert.deepEqual(world.calls, []);
      assert.equal(box.current.status, 'needsConnection');
      unmount();
    });

    await check(`${k.kind}: going offline while the request hangs settles at once (copy shown)`, async () => {
      reset();
      prime(k);
      world.hold = true;
      const { box, rerender, unmount } = mount(k.id, k.kind);
      let done = false;
      const run = box.current.fetch().then(() => {
        done = true;
      });
      await sleep(10);
      assert.equal(done, false, 'still waiting on the request');
      assert.equal(box.current.status, 'loading');
      world.offline = true;
      rerender();
      await act(async () => {
        await run;
      });
      assert.equal(box.current.status, 'ready');
      assert.deepEqual(ids(box, k), [keptId]);
      assert.equal(box.current.isFetching, false);
      unmount();
    });

    await check(`${k.kind}: going offline while the request hangs, nothing kept: needs a connection`, async () => {
      reset();
      world.hold = true;
      const { box, rerender, unmount } = mount(k.id, k.kind);
      const run = box.current.fetch();
      await sleep(10);
      world.offline = true;
      rerender();
      await act(async () => {
        await run;
      });
      assert.equal(box.current.status, 'needsConnection');
      unmount();
    });

    await check(`${k.kind}: a slow server with a copy: the copy shows after the race, and a late answer refreshes the cache only`, async () => {
      reset();
      prime(k);
      world.hold = true;
      // A wide race window: on a busy computer more than a few ms can pass
      // before this check runs, and the copy must not win the race meanwhile.
      quizTiming.copyRaceMs = 300;
      const { box, unmount } = mount(k.id, k.kind);
      let done = false;
      const run = box.current.fetch().then(() => {
        done = true;
      });
      await settle();
      assert.equal(done, false, 'inside the race window the screen still waits');
      await act(async () => {
        await run;
      });
      assert.equal(box.current.status, 'ready', 'copy shown');
      assert.deepEqual(ids(box, k), [keptId]);
      assert.equal(box.current.isFetching, false, 'not left spinning while the request goes on');
      // The server answers late with a different quiz.
      await act(async () => {
        world.pending!.resolve({ ok: true, data: answerOf(k, 9).data });
        await new Promise(r => setTimeout(r, 5));
      });
      const stored = world.state.quizCache.byKey[k.key];
      assert.deepEqual(stored.map((q: any) => q[k.orderField]), [late], 'cache refreshed');
      assert.deepEqual(ids(box, k), [keptId], 'questions on screen are not swapped');
      unmount();
    });

    await check(`${k.kind}: a late "gone" answer drops the copy but does not swap the screen`, async () => {
      reset();
      prime(k);
      world.hold = true;
      quizTiming.copyRaceMs = 20;
      const { box, unmount } = mount(k.id, k.kind);
      await act(async () => {
        await box.current.fetch();
      });
      await act(async () => {
        world.pending!.reject(Object.assign(new Error('x'), { problem: 'CLIENT_ERROR', status: 404 }));
        await new Promise(r => setTimeout(r, 5));
      });
      assert.equal(cachedLen(k.key), 0);
      assert.deepEqual(ids(box, k), [keptId]);
      unmount();
    });

    await check(`${k.kind}: an answer inside the race window wins over the copy`, async () => {
      reset();
      prime(k);
      world.hold = true;
      quizTiming.copyRaceMs = 5000;
      const { box, unmount } = mount(k.id, k.kind);
      const run = box.current.fetch();
      await settle();
      await act(async () => {
        world.pending!.resolve({ ok: true, data: answerOf(k, 9).data });
      });
      await act(async () => {
        await run;
      });
      assert.deepEqual(ids(box, k), [late], 'the fresh rows, not the copy');
      unmount();
    });

    await check(`${k.kind}: nothing kept and a hanging request: it keeps waiting (no early copy), then the timeout reads as needs a connection`, async () => {
      reset();
      world.hold = true;
      quizTiming.copyRaceMs = 20;
      const { box, unmount } = mount(k.id, k.kind);
      let done = false;
      const run = box.current.fetch().then(() => {
        done = true;
      });
      await sleep(60);
      assert.equal(done, false, 'no copy to fall back on: still waiting');
      assert.equal(box.current.status, 'loading');
      await act(async () => {
        world.pending!.reject(Object.assign(new Error('timeout'), { problem: 'TIMEOUT_ERROR' }));
      });
      await act(async () => {
        await run;
      });
      assert.equal(box.current.status, 'needsConnection');
      unmount();
    });
  }

  await check('a lesson quiz and a module quiz with one id keep separate copies', async () => {
    reset();
    const a = mount('SAME', 'lesson');
    await fetchOnce(a.box);
    const b = mount('SAME', 'level');
    await fetchOnce(b.box);
    assert.deepEqual(Object.keys(world.state.quizCache.byKey).sort(), ['lesson:SAME', 'level:SAME']);
    a.unmount();
    b.unmount();
  });

  await check('lesson quiz: an answer for an earlier id that lands after a fetch for another id has started never shows', async () => {
    reset();
    world.hold = true;
    const box: { current: any } = { current: null };
    const Probe = ({ id }: { id: string }) => {
      box.current = useQuiz(id, 'lesson');
      return null;
    };
    let r!: TestRenderer.ReactTestRenderer;
    act(() => {
      r = TestRenderer.create(h(Probe, { id: 'LQA' }));
    });
    const first = box.current.fetch();
    act(() => r.update(h(Probe, { id: 'LQB' })));
    const second = box.current.fetch();
    await sleep(5);
    assert.equal(world.pendings.length, 2, 'both requests are out');
    // The old id answers while the new one is still pending.
    await act(async () => {
      world.pendings[0].resolve({ ok: true, data: { data: [lessonRow(7)] } });
      await first;
    });
    assert.deepEqual(box.current.questions, [], 'the earlier id\'s rows are not shown');
    assert.equal(box.current.status, 'loading');
    await act(async () => {
      world.pendings[1].resolve({ ok: true, data: { data: [lessonRow(9)] } });
      await second;
    });
    assert.deepEqual(box.current.questions.map((q: any) => q.lessonquizquestionid), ['lessonqq9'], 'the current id\'s rows are');
    act(() => r.unmount());
  });

  console.log(`\nuseQuizOffline: ${passed} checks passed`);
  process.exit(0);
}
main().catch(e => {
  console.error(e);
  process.exit(1);
});
