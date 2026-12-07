/**
 * The module quiz's two API calls go to the level routes, with the right
 * method and body, and the lesson quiz's calls still go to the lesson routes.
 * Builds the real Api class and captures what axios would put on the wire by
 * swapping its adapter (as contentTranslationsHeader.ts does).
 *
 * Plain script run by `tsx` (package.json `test:modulequiz`). Exits non-zero
 * on the first failed check.
 */
import assert from 'node:assert/strict';

(globalThis as any).__DEV__ = false;
process.env.EXPO_PUBLIC_BASE_URL = 'http://student.test';
process.env.EXPO_PUBLIC_SYNC_URL = 'http://central.test';

import Api from '../Api';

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

type Wire = { method: string; url: string; body: any; timeout?: number };
/** Runs `call` on a fresh Api and returns the one request it put on the wire. */
async function wireOf(call: (api: Api) => Promise<unknown>): Promise<Wire> {
  const api = new Api();
  let seen: Wire | null = null;
  api.apiSauceInstance.axiosInstance.defaults.adapter = async config => {
    seen = {
      method: String(config.method).toLowerCase(),
      url: String(config.url),
      timeout: config.timeout,
      body: typeof config.data === 'string' ? JSON.parse(config.data) : config.data,
    };
    return { data: { data: [] }, status: 200, statusText: 'OK', headers: {}, config } as any;
  };
  await call(api);
  assert.ok(seen, 'a request was made');
  return seen as Wire;
}

const KM_LEVEL = 'ម៉ូឌុល-០១'; // an invented id with Khmer in it, as a route segment
const payload = {
  starttime: 1,
  endtime: 2,
  result: [{ iscorrect: true, levelid: 'L1', levelquizquestionid: 'lqq1', questionid: 'q1' }],
};

async function main() {
  await check('module quiz questions: GET question/level/:levelid', async () => {
    const w = await wireOf(api => api.fetchLevelQuiz('L1'));
    assert.equal(w.method, 'get');
    assert.equal(w.url, 'question/level/L1');
  });

  await check('module quiz result: POST result/level/quiz/:levelid with the result body as given', async () => {
    const w = await wireOf(api => api.saveLevelQuizResult('L1', payload as any));
    assert.equal(w.method, 'post');
    assert.equal(w.url, 'result/level/quiz/L1');
    assert.deepEqual(Object.keys(w.body).sort(), ['endtime', 'result', 'starttime']);
    assert.deepEqual(Object.keys(w.body.result[0]).sort(), ['iscorrect', 'levelid', 'levelquizquestionid', 'questionid']);
    assert.deepEqual(w.body, payload);
  });

  await check('the level id is the path segment, whatever it contains', async () => {
    assert.equal((await wireOf(api => api.fetchLevelQuiz(KM_LEVEL))).url, `question/level/${KM_LEVEL}`);
    assert.equal((await wireOf(api => api.saveLevelQuizResult(KM_LEVEL, payload as any))).url, `result/level/quiz/${KM_LEVEL}`);
  });

  await check('the lesson quiz routes are unchanged', async () => {
    const get = await wireOf(api => api.fetchQuiz('LQ1'));
    assert.deepEqual([get.method, get.url], ['get', 'question/quiz/LQ1']);
    const post = await wireOf(api => api.saveQuizResult('LQ1', { starttime: 1, result: [] }));
    assert.deepEqual([post.method, post.url], ['post', 'result/lesson/quiz/LQ1']);
  });

  await check('both quiz question fetches give up after 10 s, not the default 120 s', async () => {
    assert.equal((await wireOf(api => api.fetchQuiz('LQ1'))).timeout, 10000);
    assert.equal((await wireOf(api => api.fetchLevelQuiz('L1'))).timeout, 10000);
    assert.equal((await wireOf(api => api.fetchChapters('ls1'))).timeout, 120000, 'other calls keep the default');
  });

  await check('a timed-out quiz fetch reaches the caller as an unreachable (network) problem', async () => {
    const { isUnreachable } = require('../../quizFetch');
    const api = new Api();
    api.apiSauceInstance.axiosInstance.defaults.adapter = async config => {
      const e: any = new Error(`timeout of ${config.timeout}ms exceeded`);
      e.code = 'ECONNABORTED';
      e.config = config;
      e.isAxiosError = true;
      throw e;
    };
    for (const call of [() => api.fetchQuiz('LQ1'), () => api.fetchLevelQuiz('L1')]) {
      let caught: any;
      try {
        await call();
      } catch (e) {
        caught = e;
      }
      assert.ok(caught, 'it throws');
      assert.equal(caught.problem, 'TIMEOUT_ERROR');
      assert.equal(isUnreachable(caught), true);
    }
  });

  console.log(`\nlevelQuizRoutes: ${passed} checks passed`);
  process.exit(0);
}
main().catch(e => {
  console.error(e);
  process.exit(1);
});
