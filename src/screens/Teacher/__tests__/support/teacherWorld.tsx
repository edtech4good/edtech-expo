/**
 * The world the teacher's data hooks run in under plain node: the app's real
 * reducers (with their persisting), the real Api class over a stand-in for the
 * server, and switches for page focus, the connection and the clock.
 *
 * Import this first, then require the hooks.
 */
import Module from 'node:module';
import React from 'react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { persistStore } from 'redux-persist';

(globalThis as any).__DEV__ = false;
(globalThis as any).React = React;
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
process.env.EXPO_PUBLIC_BASE_URL = 'http://student.test';
process.env.EXPO_PUBLIC_SYNC_URL = 'http://central.test';

// The device's clock, which a test can move, or stop (`at`).
const realNow = Date.now.bind(Date);
export const clock = { skew: 0, at: null as number | null };
Date.now = () => clock.at ?? realNow() + clock.skew;
/** Stop the device's clock at this moment; call again to move it. */
export const setClock = (ms: number) => {
  clock.at = ms;
};

/** What reaches the disk: everything redux-persist writes. */
export const disk = new Map<string, string>();
/** Every key written, in order; and the keys a full disk refuses to write. */
export const writes: string[] = [];
export const full = new Set<string>();
const storage = {
  getItem: async (k: string) => disk.get(k) ?? null,
  setItem: async (k: string, v: string) => {
    if (full.has(k)) throw new Error('the disk is full');
    writes.push(k);
    disk.set(k, v);
  },
  removeItem: async (k: string) => {
    disk.delete(k);
  },
};

export const world = { offline: false };

/** The app going to the back and coming to the front. */
const appListeners = new Set<(state: string) => void>();
export const app = {
  emit: (state: 'active' | 'background' | 'inactive') => [...appListeners].forEach(l => l(state)),
  listening: () => appListeners.size,
};

const { buildRootReducer } = require('../../../../redux/rootPersist');
const makeStore = () =>
  configureStore({
    reducer: buildRootReducer(storage),
    middleware: get => get({ serializableCheck: false, immutableCheck: false }),
  });
export let store = makeStore();
export let persistor = persistStore(store as any);

// ---- the server stand-in ----------------------------------------------------
export interface Served {
  status?: number;
  /** The whole response body. */
  body?: unknown;
  /** No answer at all. */
  network?: boolean;
}
export const server = {
  requests: [] as string[],
  /** What each path answers: the last one set wins. */
  routes: new Map<string, () => Served>(),
  /** Requests wait until `release`. */
  hold: false,
  held: [] as Array<() => void>,
};
export const ok = (data: unknown): Served => ({ body: { data, error: false } });
export const serve = (path: string, answer: Served | (() => Served)) =>
  server.routes.set(path, typeof answer === 'function' ? answer : () => answer);

const Api = require('../../../../services/api/Api').default;
export const api = new Api();
api.apiSauceInstance.axiosInstance.defaults.adapter = async (config: any) => {
  const url = String(config.url);
  server.requests.push(url);
  const make = server.routes.get(url);
  // Taken when the request is made, as a server would.
  const served: Served = make ? make() : { status: 404, body: { error: true } };
  if (server.hold) await new Promise<void>(resolve => server.held.push(resolve));
  const status = served.status ?? 200;
  const response = {
    data: served.body === undefined ? undefined : JSON.parse(JSON.stringify(served.body)),
    status,
    statusText: String(status),
    headers: {},
    config,
  };
  if (served.network || status >= 300) {
    const error: any = new Error(served.network ? 'Network Error' : `status ${status}`);
    error.isAxiosError = true;
    error.config = config;
    if (!served.network) error.response = response;
    throw error;
  }
  return response;
};

// ---- stand-ins ----------------------------------------------------------------
/** Whether the page under it is the one looked at. */
export const Focus = React.createContext(true);
/** A world that draws pages takes 'react-native' out again: it brings a whole one. */
export const stubs: Record<string, unknown> = {
  'react-native': {
    __esModule: true,
    AppState: {
      addEventListener: (_type: string, listener: (state: string) => void) => {
        appListeners.add(listener);
        return { remove: () => appListeners.delete(listener) };
      },
    },
  },
  'expo-router': {
    __esModule: true,
    useFocusEffect: (effect: () => void | (() => void)) => {
      const focused = React.useContext(Focus);
      // As the real one: it learns of the navigator in an effect of its own, so
      // what it is given first runs one render after the page is on screen.
      const [ready, setReady] = React.useState(false);
      React.useEffect(() => setReady(true), []);
      React.useEffect(
        () => (ready && focused ? effect() : undefined),
        [effect, focused, ready],
      );
    },
  },
  './useConnectivity': {
    __esModule: true,
    default: () => ({ isOffline: world.offline }),
  },
  '../api/ApiContext': { __esModule: true, useApi: () => api },
  '@/redux': {
    __esModule: true,
    get store() {
      return store;
    },
    useAppSelector: useSelector,
    useAppDispatch: useDispatch,
  },
};
const anyModule = Module as any;
const load = anyModule._load;
anyModule._load = function (request: string, ...rest: unknown[]) {
  if (request in stubs) return stubs[request];
  return load.call(this, request, ...rest);
};

// ---- signing in and out -------------------------------------------------------
const { AuthenticationActions } = require('../../../../redux/slices/AuthenticationSlice');
const { clearAllData } = require('../../../../redux/CommonAction');
export const signIn = (schooluserid: string) =>
  store.dispatch(
    AuthenticationActions.updateAccessToken({
      accessToken: 'token',
      profile: { schooluserid } as any,
    }),
  );
export const signOut = () => store.dispatch(clearAllData());

/**
 * Wait for what redux-persist writes in its own time: a moment, then whatever is
 * still queued, and one more turn for it to land.
 */
export const written = () =>
  act(async () => {
    await new Promise(r => setTimeout(r, 30));
    await persistor.flush();
    await new Promise(r => setTimeout(r, 0));
  });

/**
 * The app closed and opened again: the pages go, and a new store reads what is
 * on the disk. What the last one had queued is written first.
 */
export async function reboot() {
  const { resetTeacherFlowForTest } = require('../../../../services/teacherFlow');
  mounted.splice(0).forEach(m => m.unmount());
  await persistor.flush();
  resetTeacherFlowForTest();
  store = makeStore();
  persistor = persistStore(store as any);
  await new Promise<void>(resolve => {
    const look = () => persistor.getState().bootstrapped && resolve();
    persistor.subscribe(look);
    look();
  });
}

/** A new start: signed out and in again, nothing kept, nothing asked. */
export function restart(teacher = 'teacher-1') {
  const { resetTeacherFlowForTest } = require('../../../../services/teacherFlow');
  // The pages of the check before go first, so that they ask nothing now.
  mounted.splice(0).forEach(m => m.unmount());
  resetTeacherFlowForTest();
  signOut();
  signIn(teacher);
  clock.skew = 0;
  clock.at = null;
  world.offline = false;
  server.requests = [];
  server.routes.clear();
  server.hold = false;
  server.held = [];
}

// ---- mounting hooks -----------------------------------------------------------
const TestRenderer = require('react-test-renderer');
const { act } = TestRenderer;
export { act };

const mounted: Array<{ unmount: () => void }> = [];

// An argument given as a literal ('s1') can be changed to another string.
type Wide<A> = A extends string ? string : A;

export function mount<T, A = undefined>(hook: (arg: A) => T, first?: A) {
  const box = { current: null as unknown as T };
  /** Every value the hook returned, oldest first. */
  const seen: T[] = [];
  let arg = first as A;
  let focused = true;
  const Probe = () => {
    box.current = hook(arg);
    seen.push(box.current);
    return null;
  };
  const tree = () =>
    React.createElement(
      Provider as any,
      { store },
      React.createElement(Focus.Provider, { value: focused }, React.createElement(Probe)),
    );
  let r: any;
  act(() => {
    r = TestRenderer.create(tree());
  });
  let alive = true;
  const page = {
    box,
    seen,
    get now() {
      return box.current;
    },
    rerender(next?: Wide<A>) {
      if (next !== undefined) arg = next as A;
      act(() => r.update(tree()));
    },
    blur() {
      focused = false;
      act(() => r.update(tree()));
    },
    focus() {
      focused = true;
      act(() => r.update(tree()));
    },
    unmount() {
      if (alive) act(() => r.unmount());
      alive = false;
    },
  };
  mounted.push(page);
  return page;
}

/** Let requests answer. */
export async function settle() {
  await act(async () => {
    for (let i = 0; i < 5; i += 1) await new Promise(r => setTimeout(r, 0));
  });
}

/** Answer the requests that were held (all, or the first `count`), and let them land. */
export async function release(count?: number) {
  // A request reaches the server a moment after it is made.
  await settle();
  server.held.splice(0, count ?? server.held.length).forEach(go => go());
  await settle();
}
