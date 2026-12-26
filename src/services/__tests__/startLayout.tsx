/**
 * What app/(app)/_layout.tsx hands useStartRoute, which decides where a
 * restored session goes (the decision itself is tested in session.ts).
 *
 * Plain script run by `tsx` (package.json `test:session`). Exits non-zero on the
 * first failure.
 */
import {
  act,
  assert,
  check,
  done,
  extra,
  h,
  render,
  services,
} from '../../components/ui/__tests__/a11yHarness';

let pathname = '/teacher/scores/abc';
const went: string[] = [];
const given: any[] = [];

extra['@/services/hooks/useStartRoute'] = {
  __esModule: true,
  default: (p: unknown) => given.push(p),
  START_ROUTE_COVER_MAX_MS: 4000,
};
extra['@/services/hooks/useEndSession'] = {
  __esModule: true,
  default: () => () => undefined,
};
extra['@/services/secureToken'] = {
  __esModule: true,
  getAccessToken: async () => 'a-token',
  clearAccessToken: async () => undefined,
};
extra['@/services/pendingResultsQueue'] = {
  __esModule: true,
  reconnectFlushAction: () => 'none',
};
const profile = { schooluserid: 'u1', schooluserrole: 2 };
const pending: unknown[] = [];
extra['@/redux'] = {
  __esModule: true,
  useAppSelector: (select: () => unknown) => select(),
  useAppDispatch: () => () => undefined,
};
extra['@/redux/slices'] = {
  __esModule: true,
  AuthenticationActions: { updateAccessToken: () => ({}) },
  getAccessToken: () => 'a-token',
  getPendingResults: () => pending,
  getProfile: () => profile,
  getSelectedLanguage: () => 'en',
};
extra['@/screens'] = { __esModule: true, StartScreen: () => null };
const Stack: any = () => null;
Stack.Screen = () => null;
extra['expo-router'] = {
  __esModule: true,
  router: { replace: (to: string) => went.push(to) },
  Stack,
  usePathname: () => pathname,
};
extra['i18next'] = {
  __esModule: true,
  default: { changeLanguage: () => undefined },
};
extra['@react-native-community/netinfo'] = {
  __esModule: true,
  default: { addEventListener: () => () => undefined },
};
const api = {
  setUnauthorizedHandler: () => undefined,
  setHeaders: async () => undefined,
};
Object.assign(services, {
  useApi: () => api,
  flushPendingResults: async () => undefined,
});

async function main() {
  const Layout = require('../../../app/(app)/_layout').default;
  const r = render(h(Layout));
  const first = given[0];
  // Let start-up read the token and finish.
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 0));
  });
  // The router reports '/' for a moment: the opened address must be kept.
  pathname = '/';
  act(() => r.update(h(Layout)));
  const started = given[given.length - 1];

  check('it is ready only once start-up is over', () => {
    assert.deepEqual([first.isReady, first.pendingStart], [false, null]);
    assert.deepEqual(
      [started.isReady, started.pendingStart],
      [true, '/teacher'],
    );
  });
  check(
    'it is given the address the app was opened on, and the one it is at',
    () => {
      assert.deepEqual(
        [started.openedOn, started.pathname],
        ['/teacher/scores/abc', '/'],
      );
    },
  );
  check('its replace navigates, and keeps its identity', () => {
    started.replace('/home');
    assert.deepEqual(went, ['/home']);
    assert.equal(started.replace, first.replace);
  });
  check('its finish ends the pending start, and keeps its identity', () => {
    assert.equal(started.finish, first.finish);
    act(() => started.finish());
    assert.equal(given[given.length - 1].pendingStart, null);
  });
  done();
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
