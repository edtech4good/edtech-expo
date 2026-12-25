/**
 * The quiz hook for the two kinds of quiz: a lesson quiz asks the lesson quiz
 * route and sorts by `lessonquizquestionorder`, queues its result as 'quiz';
 * a module quiz asks the level route, sorts by `levelquizquestionorder` and
 * queues its result as 'levelquiz' against the levelid. Both overlay the
 * learner's language on the questions, and the awards check follows a synced
 * save only where the design has awards.
 *
 * Runs the REAL useQuiz with the API, the queue and the store stood in for.
 *
 * Plain script run by `tsx` (package.json `test:modulequiz`). Exits non-zero
 * on the first failed check.
 */
import Module from 'node:module';
import assert from 'node:assert/strict';
import React from 'react';

const h = React.createElement;

const world = {
  language: 'en',
  isCorporate: true,
  calls: [] as Array<[string, string]>,
  submitted: [] as any[],
  synced: true,
  awardsChecks: [] as number[],
  levelAnswer: undefined as any,
  lessonAnswer: undefined as any,
};
const api = {
  fetchLevelQuiz: async (id: string) => {
    world.calls.push(['fetchLevelQuiz', id]);
    return { ok: true, data: world.levelAnswer };
  },
  fetchQuiz: async (id: string) => {
    world.calls.push(['fetchQuiz', id]);
    return { ok: true, data: world.lessonAnswer };
  },
};
const extra: Record<string, unknown> = {
  '../api/ApiContext': { __esModule: true, useApi: () => api },
  '../pendingResults': {
    __esModule: true,
    submitResult: async (_api: unknown, input: unknown) => {
      world.submitted.push(input);
      return { synced: world.synced };
    },
  },
  '../awards': {
    __esModule: true,
    refreshAwardsAfterResult: (_api: unknown, startMs: number) => {
      world.awardsChecks.push(startMs);
    },
  },
  './hooks/useDesign': {
    __esModule: true,
    default: () => ({ design: world.isCorporate ? 'corporate' : 'no-awards' }),
  },
  './useConnectivity': { __esModule: true, default: () => ({ isOffline: false }) },
  // No quiz is kept on the device here (the offline cases are in useQuizOffline.tsx).
  '@/redux': {
    __esModule: true,
    useAppSelector: (select: (s: unknown) => unknown) => select({ quizCache: { byKey: {}, order: [] } }),
    useAppDispatch: () => () => undefined,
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

/** Mounts a component that runs the hook and hands back its latest value. */
function mount(quizId: string, kind?: 'lesson' | 'level') {
  const box: { current: any } = { current: null };
  const Probe = () => {
    box.current = kind ? useQuiz(quizId, kind) : useQuiz(quizId);
    return null;
  };
  let r!: TestRenderer.ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(h(Probe));
  });
  return { box, unmount: () => act(() => r.unmount()) };
}

const levelRow = (n: number, order: number, question: unknown = choiceQuestion()) => ({
  levelid: 'L1',
  levelquizquestionid: `lqq${n}`,
  levelquizquestionorder: order,
  questionid: `q${n}`,
  question,
});
const lessonRow = (n: number, order: number) => ({
  lessonquizid: 'LQ1',
  lessonquizquestionid: `lessonqq${n}`,
  lessonquizquestionorder: order,
  questionid: `q${n}`,
  question: choiceQuestion(),
});
const reset = () => {
  world.language = 'en';
  world.isCorporate = true;
  world.calls = [];
  world.submitted = [];
  world.synced = true;
  world.awardsChecks = [];
  world.levelAnswer = { data: { levelid: 'L1', levelquizquestions: [levelRow(2, 20), levelRow(1, 10), levelRow(3, 30)] } };
  world.lessonAnswer = { data: [lessonRow(2, 20), lessonRow(1, 10)] };
};

async function main() {
  await check('module quiz: asks the level route with the levelid and sorts by levelquizquestionorder', async () => {
    reset();
    const { box, unmount } = mount('L1', 'level');
    await act(async () => {
      await box.current.fetch();
    });
    assert.deepEqual(world.calls, [['fetchLevelQuiz', 'L1']]);
    assert.deepEqual(box.current.questions.map((q: any) => q.levelquizquestionid), ['lqq1', 'lqq2', 'lqq3']);
    unmount();
  });

  await check('module quiz: a level with no questions (404, no data) gives an empty list', async () => {
    reset();
    world.levelAnswer = undefined;
    const { box, unmount } = mount('L1', 'level');
    await act(async () => {
      await box.current.fetch();
    });
    assert.deepEqual(box.current.questions, []);
    unmount();
  });

  await check('module quiz: the learner language is laid over the questions', async () => {
    reset();
    world.levelAnswer = { data: { levelquizquestions: [levelRow(1, 1, choiceQuestion(1, CHOICE_KM))] } };
    world.language = 'km';
    const { box, unmount } = mount('L1', 'level');
    await act(async () => {
      await box.current.fetch();
    });
    assert.equal(box.current.questions[0].question.questionobject.questionheading.headingtext, CHOICE_KM.headingtext);
    unmount();
  });

  await check('module quiz: the result is queued as a levelquiz against the levelid', async () => {
    reset();
    const { box, unmount } = mount('L1', 'level');
    const payload = { starttime: 5, endtime: 9, result: [] };
    await act(async () => {
      const saved = await box.current.saveResult(payload);
      assert.equal(saved.synced, true);
    });
    assert.deepEqual(world.submitted, [{ kind: 'levelquiz', lessonId: 'L1', payload }]);
    unmount();
  });

  await check('lesson quiz (default kind): the lesson quiz route, lessonquizquestionorder, queued as quiz', async () => {
    reset();
    const { box, unmount } = mount('LQ1');
    await act(async () => {
      await box.current.fetch();
    });
    assert.deepEqual(world.calls, [['fetchQuiz', 'LQ1']]);
    assert.deepEqual(box.current.questions.map((q: any) => q.lessonquizquestionid), ['lessonqq1', 'lessonqq2']);
    const payload = { starttime: 5, result: [] };
    await act(async () => {
      await box.current.saveResult(payload);
    });
    assert.deepEqual(world.submitted, [{ kind: 'quiz', lessonId: 'LQ1', payload }]);
    unmount();
  });

  await check('awards are looked for after a synced save where the design has awards, for either kind', async () => {
    for (const [kind, id] of [['level', 'L1'], ['lesson', 'LQ1']] as const) {
      reset();
      const a = mount(id, kind);
      await act(async () => {
        await a.box.current.saveResult({ starttime: 111, result: [] });
      });
      assert.deepEqual(world.awardsChecks, [111], `${kind}: checked`);
      a.unmount();

      reset();
      world.synced = false;
      const b = mount(id, kind);
      await act(async () => {
        await b.box.current.saveResult({ starttime: 111, result: [] });
      });
      assert.deepEqual(world.awardsChecks, [], `${kind}: not checked while unsynced`);
      b.unmount();

      reset();
      world.isCorporate = false;
      const c = mount(id, kind);
      await act(async () => {
        await c.box.current.saveResult({ starttime: 111, result: [] });
      });
      assert.deepEqual(world.awardsChecks, [], `${kind}: not checked in a design without awards`);
      c.unmount();
    }
  });

  console.log(`\nuseQuizKind: ${passed} checks passed`);
  process.exit(0);
}
main().catch(e => {
  console.error(e);
  process.exit(1);
});
