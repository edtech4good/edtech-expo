/**
 * The practice fetch gives up after 10 s, passed per call the way the quiz
 * calls pass theirs (so a hung connection reads as "needs a connection"
 * instead of waiting two minutes); the route is unchanged and the client's
 * default is untouched. Builds the real Api class and reads what axios would
 * put on the wire by swapping its adapter.
 *
 * Plain script run by `tsx` (package.json `test:offlinepractice`). Exits
 * non-zero on the first failed check.
 */
import assert from 'node:assert/strict';

(globalThis as any).__DEV__ = false;
process.env.EXPO_PUBLIC_BASE_URL = 'http://student.test';
process.env.EXPO_PUBLIC_SYNC_URL = 'http://central.test';

import Api from '../Api';

async function main() {
  const api = new Api();
  let seen: { url: string; timeout?: number; method: string } | null = null;
  api.apiSauceInstance.axiosInstance.defaults.adapter = async config => {
    seen = { url: String(config.url), timeout: config.timeout, method: String(config.method).toLowerCase() };
    return { data: { data: [] }, status: 200, statusText: 'OK', headers: {}, config } as any;
  };
  await api.fetchPractice('pr1');
  assert.deepEqual(seen, { url: 'question/practice/pr1', timeout: 10000, method: 'get' });
  console.log('ok  the practice fetch: same route, 10 s timeout');
  seen = null;
  await api.fetchQuiz('qz1');
  assert.equal((seen as any).timeout, 10000);
  console.log('ok  the quiz fetch keeps its own');
  console.log('\npracticeTimeout: 2 checks passed');
  process.exit(0);
}
main().catch(e => {
  console.error(e);
  process.exit(1);
});
