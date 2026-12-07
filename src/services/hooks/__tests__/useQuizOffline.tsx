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
  state: { quizCache: { byKey: {}, order: [] } } as any,
};
const throwApi = () => {
  const e: any = new Error('x');
  e.problem = world.fail!.problem;
  e.status = world.fail!.status;
  throw e;
};
const api = {
  fetchLevelQuiz: async (id: string) => {
    world.calls.push(`level:${id}`);
    if (world.fail) throwApi();
    return { ok: true, data: world.levelAnswer };
  },
  fetchQuiz: async (id: string) => {
    world.calls.push(`lesson:${id}`);
    if (world.fail) throwApi();
    return { ok: true, data: world.lessonAnswer };
  },
};
// eslint-disable-next-line import/first
import { quizCacheSlice } from '../../../redux/slices/QuizCacheSlice';

const extra: Record<string, unknown> = {
  '../api/ApiContext': { __esModule: true, useApi: () => api },
  '../pendingResults': { __esModule: true, submitResult: async () => ({ synced: true }) },
  '../awards': { __esModule: true, refreshAwardsAfterResult: () => undefined },
  './useDesign': { __esModule: true, default: () => ({ isCorporate: true }) },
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
  world.state = { quizCache: { byKey: {}, order: [] } };
  world.levelAnswer = { data: { levelquizquestions: [levelRow(2), levelRow(1)] } };
  world.lessonAnswer = { data: [lessonRow(2), lessonRow(1)] };
};
const cachedLen = (key: string) => (world.state.quizCache.byKey[key] ?? []).length;
const fetchOnce = async (box: any) => {
  await act(async () => {
    await box.current.fetch();
  });
};
const prime = (k: (typeof KINDS)[number]) => {
  // A copy from an earlier online visit: one question the server answers differently now.
  const rows = k.kind === 'level' ? [levelRow(7)] : [lessonRow(7)];
  world.state = {
    quizCache: { byKey: { [k.key]: rows }, order: [k.key] },
  };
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
      world.state = {
        quizCache: {
          byKey: { [k.key]: [k.kind === 'level' ? levelRow(1, q) : lessonRow(1, q)] },
          order: [k.key],
        },
      };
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

  console.log(`\nuseQuizOffline: ${passed} checks passed`);
  process.exit(0);
}
main().catch(e => {
  console.error(e);
  process.exit(1);
});
