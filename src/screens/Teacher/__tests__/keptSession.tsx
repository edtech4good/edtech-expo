/**
 * Every way a session ends, and what is left of the teacher's answers on the
 * device after each: the real start-up and refused-token handling of
 * app/(app)/_layout.tsx, the real sign-in and sign-out, the Api class over a
 * stand-in server, and the app's reducers over an in-memory storage.
 */
import assert from 'node:assert/strict';
import React from 'react';
import { Provider } from 'react-redux';
import { check, main } from './support/checks';
import { answers, ASOF } from './support/answers';
import {
  act,
  api,
  disk,
  mount,
  ok,
  reboot,
  release,
  restart,
  serve,
  server,
  settle,
  signOut,
  store,
  stubs,
  writes,
  written,
} from './support/teacherWorld';

/** Where the token is kept (SecureStore; the tab's storage on the web). */
const secure = { token: null as string | null };
const secureToken = {
  __esModule: true,
  getAccessToken: async () => secure.token,
  setAccessToken: async (token: string) => {
    secure.token = token;
  },
  clearAccessToken: async () => {
    secure.token = null;
  },
};
const went: string[] = [];
const Nothing = () => null;
const Stack = Object.assign(Nothing, { Screen: Nothing });
const Decoder = require('../../../utils/decoder/Decoder').default;

Object.assign(stubs['@/redux'] as object, {
  clearAllData: require('../../../redux/CommonAction').clearAllData,
});
Object.assign(stubs['react-native'] as object, {
  Platform: { OS: 'android' },
  StyleSheet: { create: (s: unknown) => s, absoluteFill: {} },
  View: 'View',
});
Object.assign(stubs['expo-router'] as object, {
  router: { replace: (to: string) => went.push(to) },
  Stack,
  usePathname: () => '/teacher',
});
Object.assign(stubs, {
  '@/services/secureToken': secureToken,
  '../secureToken': secureToken,
  '@/services': {
    __esModule: true,
    useApi: () => api,
    flushPendingResults: async () => undefined,
  },
  '@/screens': { __esModule: true, StartScreen: Nothing },
  '@react-native-community/netinfo': {
    __esModule: true,
    default: { addEventListener: () => () => undefined },
  },
  i18next: { __esModule: true, default: { changeLanguage: async () => undefined } },
  '@/utils': { __esModule: true, Decoder },
  '@/transforms': { __esModule: true, toAuthPayload: (payload: unknown) => payload },
  '@/services/devThemeOverride': { __esModule: true, isDevPillTouched: () => false },
  '../pendingResults': { __esModule: true, flushPendingResults: async () => undefined },
});

const Layout = require('../../../../app/(app)/_layout').default;
const useAuth = require('../../../services/hooks/useAuth').default;
const useTeacherPage = require('../../../services/hooks/useTeacherPage').default;

const KEY = 'persist:teacherPages';
const NAMES = /សុខា|Testa|testa\.k/;
const TEACHER = { schooluserid: 'teacher-1', schooluserrole: 2 };
const OTHER = { schooluserid: 'teacher-2', schooluserrole: 2 };
const LEARNER = { schooluserid: 'learner-1', schooluserrole: 4 };
const tokenOf = (profile: object) =>
  `x.${Buffer.from(JSON.stringify(profile)).toString('base64')}.y`;

const state = () => store.getState() as any;
const inMemory = () => Object.keys(state().teacherPages.entries).sort();
const everything = () => [...disk.values()].join('\n');

const overview = () => {
  const answer = answers.overview('s1');
  answer.learners[0].firstname = 'សុខា';
  return answer;
};
const PATH = 'teacher/classes/s1/overview';
const useOverview = () => useTeacherPage('overview/s1', () => api.fetchTeacherOverview('s1'));
const useLearner = () =>
  useTeacherPage('learner/st1', () => api.fetchTeacherLearner('st1'));

let running: { unmount: () => void } | undefined;
/** The app as it starts: a new store from the disk, then its own start-up. */
async function launch() {
  if (running) act(() => running!.unmount());
  running = undefined;
  await reboot();
  api.clearAuthHeader();
  went.length = 0;
  const TestRenderer = require('react-test-renderer');
  act(() => {
    running = TestRenderer.create(
      React.createElement(Provider as any, { store }, React.createElement(Layout)),
    );
  });
  await settle();
  await written();
}

/** A teacher who has looked at the class and one learner; the app is running. */
async function visited() {
  if (running) act(() => running!.unmount());
  running = undefined;
  restart();
  signOut();
  await written();
  disk.clear();
  secure.token = tokenOf(TEACHER);
  // Signed in as the app does it: a start with the token.
  await launch();
  serve(PATH, ok(overview()));
  serve('teacher/learners/st1', ok(answers.learner()));
  const pages = [mount(useOverview), mount(useLearner)];
  await settle();
  await written();
  // Left again, so that they ask nothing for whoever comes next.
  pages.forEach(p => p.unmount());
  assert.ok(disk.get(KEY)!.includes('សុខា'), 'a name is kept before the session ends');
  assert.ok(disk.get(KEY)!.includes('testa.k'));
  server.requests = [];
}

/** Nothing of a teacher's answers anywhere on the device. */
function assertGone() {
  assert.equal(disk.has(KEY), false, 'no key');
  assert.ok(!NAMES.test(everything()), 'no name under any key');
}

main(async () => {
  await check('the app closed and opened again: the same teacher has them', async () => {
    await visited();
    await launch();
    assert.equal(state().authentication.profile.schooluserid, 'teacher-1');
    assert.deepEqual(inMemory(), ['learner/st1', 'overview/s1']);
    assert.ok(disk.get(KEY)!.includes('សុខា'));
    assert.ok(!went.includes('/login'));
  });

  await check('signing out', async () => {
    await visited();
    const auth = mount(() => useAuth());
    await act(() => auth.now.logout());
    await written();
    assert.equal(secure.token, null);
    assert.ok(went.includes('/login'));
    assert.deepEqual(inMemory(), []);
    assertGone();
    await launch();
    assert.deepEqual(inMemory(), []);
    assertGone();
  });

  await check('a token the server refuses: the session ends and nothing is left', async () => {
    await visited();
    serve(PATH, { status: 401, body: { error: true } });
    const page = mount(useOverview);
    await act(() => page.now.refresh());
    await settle();
    await written();
    assert.equal(secure.token, null);
    assert.ok(went.includes('/login'));
    assertGone();
  });

  await check('an answer still out when the token is refused is not written afterwards', async () => {
    await visited();
    server.hold = true;
    const late = mount(useLearner);
    const refreshed = late.now.refresh();
    await settle();
    server.hold = false;
    serve(PATH, { status: 401, body: { error: true } });
    const page = mount(useOverview);
    await act(() => page.now.refresh());
    await release();
    await refreshed;
    await written();
    assert.deepEqual(inMemory(), []);
    assertGone();
  });

  await check('a kept token the server refuses at the first request after a start', async () => {
    await visited();
    await launch();
    assert.ok(disk.has(KEY));
    serve(PATH, { status: 401, body: { error: true } });
    mount(useOverview);
    await settle();
    await written();
    assert.equal(secure.token, null);
    assertGone();
  });

  for (const [who, profile] of [
    ['another teacher', OTHER],
    ['a learner', LEARNER],
  ] as const) {
    await check(`${who} signing in without a sign-out before`, async () => {
      await visited();
      serve('/auth/login', ok({ accessToken: tokenOf(profile) }));
      const auth = mount(() => useAuth());
      await act(() => auth.now.login({ username: 'x', password: 'y' } as any));
      await written();
      assert.equal(state().authentication.profile.schooluserid, profile.schooluserid);
      assert.deepEqual(inMemory(), []);
      assertGone();
    });
  }

  await check('a start whose token is gone (a closed web tab, a lost keystore)', async () => {
    await visited();
    secure.token = null;
    await launch();
    assert.equal(state().authentication.profile, undefined);
    assertGone();
  });

  await check('a start with no token and no remembered profile', async () => {
    await visited();
    await written();
    secure.token = null;
    disk.delete('persist:root');
    await launch();
    assert.equal(state().authentication.profile, undefined);
    assert.deepEqual(inMemory(), []);
    assertGone();
  });

  await check('a start with a token that says nobody, and no remembered profile', async () => {
    await visited();
    secure.token = 'not-a-token';
    disk.delete('persist:root');
    await launch();
    assert.equal(secure.token, null);
    assertGone();
  });

  await check('a start with another account\'s token', async () => {
    await visited();
    secure.token = tokenOf(OTHER);
    await launch();
    assert.equal(state().authentication.profile.schooluserid, 'teacher-2');
    assert.deepEqual(inMemory(), []);
    assertGone();
  });

  await check('a start with the token but no remembered profile keeps them', async () => {
    await visited();
    disk.delete('persist:root');
    await launch();
    assert.deepEqual(inMemory(), ['learner/st1', 'overview/s1']);
  });

  await check('a learner\'s start and session write nothing under the key', async () => {
    await visited();
    const auth = mount(() => useAuth());
    await act(() => auth.now.logout());
    await written();
    writes.length = 0;
    secure.token = tokenOf(LEARNER);
    await launch();
    const learner = mount(() => useAuth());
    await act(() => learner.now.logout());
    await written();
    assert.ok(writes.includes('persist:root'));
    assert.ok(!writes.includes(KEY));
    assertGone();
  });
});
