/**
 * Where the app's own store keeps the teacher's answers: the tab's storage on
 * the web, AsyncStorage on a phone, and that a slow read loses nothing. The
 * real redux/Store over two in-memory storages.
 */
import Module from 'node:module';
import assert from 'node:assert/strict';
import { check, main } from './support/checks';
import { answers } from './support/answers';

(globalThis as any).__DEV__ = false;

const KEY = 'persist:teacherPages';
/** A phone's AsyncStorage, and a browser tab's storage. */
const phone = new Map<string, string>();
const tab = new Map<string, string>();
/** How long a read of the teacher's answers takes. */
let slow = 0;
const realTimeout = globalThis.setTimeout;

const asyncStorage = {
  getItem: async (key: string) => {
    if (key === KEY && slow) await new Promise(r => realTimeout(r, slow));
    return phone.get(key) ?? null;
  },
  setItem: async (key: string, value: string) => void phone.set(key, value),
  removeItem: async (key: string) => void phone.delete(key),
};
(globalThis as any).sessionStorage = {
  getItem: (key: string) => tab.get(key) ?? null,
  setItem: (key: string, value: string) => void tab.set(key, value),
  removeItem: (key: string) => void tab.delete(key),
};

const platform = { OS: 'web' };
const stubs: Record<string, unknown> = {
  'react-native': { __esModule: true, Platform: platform },
  '@react-native-async-storage/async-storage': { __esModule: true, default: asyncStorage },
  '@/services/secureToken': { __esModule: true, setAccessToken: async () => undefined },
};
const anyModule = Module as any;
const load = anyModule._load;
anyModule._load = function (request: string, ...rest: unknown[]) {
  if (request in stubs) return stubs[request];
  return load.call(this, request, ...rest);
};

const { AuthenticationActions } = require('../../../redux/slices/AuthenticationSlice');
const { TeacherPagesActions } = require('../../../redux/slices/TeacherPagesSlice');

/** The app as it starts on this platform, once its storage has been read. */
async function start(os: 'web' | 'android') {
  platform.OS = os;
  delete require.cache[require.resolve('../../../redux/Store')];
  const { store, persistor } = require('../../../redux/Store');
  await new Promise<void>(resolve => {
    const look = () => persistor.getState().bootstrapped && resolve();
    persistor.subscribe(look);
    look();
  });
  return { store, persistor };
}

async function kept(os: 'web' | 'android') {
  phone.clear();
  tab.clear();
  const { store, persistor } = await start(os);
  store.dispatch(
    AuthenticationActions.updateAccessToken({
      accessToken: 'token',
      profile: { schooluserid: 'teacher-1' } as any,
    }),
  );
  store.dispatch(
    TeacherPagesActions.save({
      ownerId: 'teacher-1',
      key: 'classes',
      data: answers.classes(),
      savedAt: Date.now(),
    }),
  );
  await persistor.flush();
  await new Promise(r => realTimeout(r, 30));
}

main(async () => {
  await check('on the web the answers are kept in the tab’s storage', async () => {
    await kept('web');
    assert.ok(tab.get(KEY)?.includes('Class 1A'));
    assert.ok(!phone.has(KEY));
    assert.ok(phone.has('persist:root'));
  });

  await check('on a phone they are kept in AsyncStorage', async () => {
    await kept('android');
    assert.ok(phone.get(KEY)?.includes('Class 1A'));
    assert.equal(tab.size, 0);
  });

  await check('a slow read does not lose what is kept', async () => {
    await kept('android');
    slow = 60;
    // Whatever would give up after a while does so at once.
    (globalThis as any).setTimeout = (run: () => void, ms = 0, ...args: unknown[]) =>
      (realTimeout as any)(run, ms >= 1000 ? 1 : ms, ...args);
    try {
      const { store } = await start('android');
      assert.deepEqual(Object.keys(store.getState().teacherPages.entries), ['classes']);
    } finally {
      globalThis.setTimeout = realTimeout;
      slow = 0;
    }
  });
});
