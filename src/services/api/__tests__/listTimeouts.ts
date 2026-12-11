/**
 * The four list calls a learner drills through (curricula, grades, modules,
 * the lessons of a module) give up after 15 s, passed per call the way the
 * quiz calls pass theirs; the client's default (120 s) is unchanged and every
 * other call keeps it. A timed-out list call reaches the caller as a network
 * problem, which the list hooks turn into "needs a connection". Builds the
 * real Api class and reads what axios would put on the wire by swapping its
 * adapter.
 *
 * Plain script run by `tsx` (package.json `test:offlinelists`). Exits non-zero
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

async function wireOf(call: (api: Api) => Promise<unknown>): Promise<{ url: string; timeout?: number; method: string }> {
  const api = new Api();
  let seen: { url: string; timeout?: number; method: string } | null = null;
  api.apiSauceInstance.axiosInstance.defaults.adapter = async config => {
    seen = { url: String(config.url), timeout: config.timeout, method: String(config.method).toLowerCase() };
    return { data: { data: [] }, status: 200, statusText: 'OK', headers: {}, config } as any;
  };
  await call(api);
  assert.ok(seen, 'a request was made');
  return seen as any;
}

async function main() {
  const LISTS: Array<[string, (api: Api) => Promise<unknown>, string]> = [
    ['curricula', api => api.fetchSubjects(), 'curriculum/subjects'],
    ['grades', api => api.fetchCourses('cur1'), 'grade/curriculum/cur1'],
    ['modules', api => api.fetchUnits('g1'), 'level/grade/g1'],
    ['lessons of a module', api => api.fetchLevels('lv1'), 'lesson/level/lv1'],
  ];
  for (const [label, call, url] of LISTS) {
    await check(`${label}: the same route as before, with a 15 s timeout`, async () => {
      const w = await wireOf(call);
      assert.equal(w.method, 'get');
      assert.equal(w.url, url);
      assert.equal(w.timeout, 15000);
    });
  }

  await check('the constant is 15 s, the default is still 120 s, the quiz timeout is still 10 s', async () => {
    const api = new Api();
    assert.equal(api.LIST_REQUEST_TIMEOUT_LENGTH, 15000);
    assert.equal(api.REQUEST_TIMEOUT_LENGTH, 120000);
    assert.equal(api.QUIZ_REQUEST_TIMEOUT_LENGTH, 10000);
    assert.equal(api.apiSauceInstance.axiosInstance.defaults.timeout, 120000, 'the client default is unchanged');
  });

  await check('other calls keep the default timeout', async () => {
    assert.equal((await wireOf(api => api.fetchChapters('ls1'))).timeout, 120000);
    assert.equal((await wireOf(api => api.fetchAllUnits())).timeout, 120000);
  });

  await check('a timed-out list call reaches the caller as an unreachable (network) problem', async () => {
    const { isNetworkProblem } = require('../networkProblem');
    const { failureReason } = require('../listFailure');
    const api = new Api();
    api.apiSauceInstance.axiosInstance.defaults.adapter = async config => {
      const e: any = new Error(`timeout of ${config.timeout}ms exceeded`);
      e.code = 'ECONNABORTED';
      e.config = config;
      e.isAxiosError = true;
      throw e;
    };
    for (const [, call] of LISTS) {
      let caught: any;
      try {
        await call(api);
      } catch (e) {
        caught = e;
      }
      assert.ok(caught, 'it throws');
      assert.equal(caught.problem, 'TIMEOUT_ERROR');
      assert.equal(isNetworkProblem(caught.problem), true);
      assert.equal(failureReason(caught), 'needsConnection');
    }
  });

  console.log(`\nlistTimeouts: ${passed} checks passed`);
  process.exit(0);
}
main().catch(e => {
  console.error(e);
  process.exit(1);
});
