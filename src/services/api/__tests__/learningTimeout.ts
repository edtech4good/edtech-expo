/**
 * The learning item's record (the video screen) gives up after 15 s, passed
 * per call so a hung connection reads as unreachable instead of waiting two
 * minutes; the route is unchanged and the client's default is untouched.
 * Builds the real Api class and reads what axios would put on the wire by
 * swapping its adapter.
 *
 * Plain script run by `tsx` (package.json `test:offlinepolish`). Exits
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
    return { data: { data: {} }, status: 200, statusText: 'OK', headers: {}, config } as any;
  };
  await api.fetchVideoPath('L1');
  assert.deepEqual(seen, { url: 'lesson/learning/L1', timeout: 15000, method: 'get' });
  console.log('ok  the learning item fetch: same route, 15 s timeout');
  assert.equal(api.REQUEST_TIMEOUT_LENGTH, 120000, 'the default is untouched');
  console.log('ok  the global default is untouched');
  console.log('\nlearningTimeout: 2 checks passed');
  process.exit(0);
}
main().catch(e => {
  console.error(e);
  process.exit(1);
});
