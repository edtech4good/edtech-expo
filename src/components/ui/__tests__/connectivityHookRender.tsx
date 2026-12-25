/**
 * The learner app's connectivity flag (useConnectivity), read through a rendered
 * component, with NetInfo, navigator.onLine and the window online/offline events
 * as stand-ins.
 *
 * On web the flag follows navigator.onLine: NetInfo can re-send an older state after
 * the browser has gone offline, and that must not switch the banner off again. On
 * native the flag follows NetInfo's isConnected, where null (unknown) is online.
 *
 * Plain script run by `tsx` (package.json `test:dialogs`). Exits non-zero on the
 * first failure.
 */
import { act, assert, check, done, extra, h, render, state } from './a11yHarness';
import type { ReactTestRenderer } from './a11yHarness';
import React from 'react';

type NetListener = (s: { isConnected: boolean | null }) => void;
const netListeners: NetListener[] = [];
extra['@react-native-community/netinfo'] = {
  __esModule: true,
  default: {
    addEventListener: (fn: NetListener) => {
      netListeners.push(fn);
      return () => {
        const i = netListeners.indexOf(fn);
        if (i >= 0) netListeners.splice(i, 1);
      };
    },
  },
};

// Stand-ins for the browser globals the hook reads.
const nav = { onLine: true };
Object.defineProperty(globalThis, 'navigator', { value: nav, configurable: true, writable: true });
const windowListeners: Record<string, Array<() => void>> = {};
const fakeWindow = {
  addEventListener: (type: string, fn: () => void) => {
    (windowListeners[type] ??= []).push(fn);
  },
  removeEventListener: (type: string, fn: () => void) => {
    windowListeners[type] = (windowListeners[type] ?? []).filter(f => f !== fn);
  },
};
const setWeb = (online: boolean) => {
  state.os = 'web';
  nav.onLine = online;
  (globalThis as any).window = fakeWindow;
};
const setNative = () => {
  state.os = 'android';
  delete (globalThis as any).window;
};
const netinfo = (isConnected: boolean | null) => act(() => netListeners.forEach(fn => fn({ isConnected })));
const browser = (type: 'online' | 'offline') =>
  act(() => (windowListeners[type] ?? []).forEach(fn => fn()));

const useConnectivity = () => require('../../../services/hooks/useConnectivity').default();
function Probe() {
  const { isOffline } = useConnectivity();
  return h('span', { 'data-off': String(isOffline) });
}
const flag = (r: ReactTestRenderer) =>
  r.root.findAll(n => typeof n.type === 'string' && n.props['data-off'] !== undefined)[0].props['data-off'];
const mountProbe = () => render(h(Probe));
const unmount = (r: ReactTestRenderer) => act(() => r.unmount());

// ------------------------------------------------------------------ pure function
const { isOfflineNow } = require('../../../services/connectivityInitial');
check('isOfflineNow on web follows navigator.onLine and ignores NetInfo', () => {
  assert.equal(isOfflineNow('web', { onLine: false }, { isConnected: true }), true);
  assert.equal(isOfflineNow('web', { onLine: false }, null), true);
  assert.equal(isOfflineNow('web', { onLine: true }, { isConnected: false }), false);
  assert.equal(isOfflineNow('web', { onLine: true }, undefined), false);
  assert.equal(isOfflineNow('web', undefined, { isConnected: false }), false);
});
check('isOfflineNow elsewhere follows NetInfo isConnected; null and undefined are online', () => {
  assert.equal(isOfflineNow('android', undefined, { isConnected: false }), true);
  assert.equal(isOfflineNow('ios', undefined, { isConnected: null }), false);
  assert.equal(isOfflineNow('android', undefined, { isConnected: true }), false);
  assert.equal(isOfflineNow('android', undefined, undefined), false);
  assert.equal(isOfflineNow('ios', { onLine: false }, { isConnected: true }), false);
});

// ------------------------------------------------------------------ web, through the hook
check('web: online at start, the browser goes offline -> offline', () => {
  setWeb(true);
  const r = mountProbe();
  assert.equal(flag(r), 'false');
  nav.onLine = false;
  browser('offline');
  assert.equal(flag(r), 'true');
  unmount(r);
});
check('web: NetInfo says connected while the browser is still offline -> still offline', () => {
  setWeb(false);
  const r = mountProbe();
  assert.equal(flag(r), 'true');
  netinfo(true);
  assert.equal(flag(r), 'true');
  unmount(r);
});
check('web: the browser comes back online and the window event fires -> online', () => {
  setWeb(false);
  const r = mountProbe();
  netinfo(true);
  nav.onLine = true;
  browser('online');
  assert.equal(flag(r), 'false');
  unmount(r);
});
check('web: NetInfo says disconnected while the browser is online -> still online', () => {
  setWeb(true);
  const r = mountProbe();
  netinfo(false);
  assert.equal(flag(r), 'false');
  unmount(r);
});

// ------------------------------------------------------------------ native, through the hook
check('native: NetInfo isConnected false -> offline', () => {
  setNative();
  const r = mountProbe();
  assert.equal(flag(r), 'false');
  netinfo(false);
  assert.equal(flag(r), 'true');
  unmount(r);
});
check('native: NetInfo isConnected null (unknown) -> online', () => {
  setNative();
  const r = mountProbe();
  netinfo(false);
  netinfo(null);
  assert.equal(flag(r), 'false');
  unmount(r);
});
check('native: NetInfo isConnected true -> online', () => {
  setNative();
  const r = mountProbe();
  netinfo(false);
  netinfo(true);
  assert.equal(flag(r), 'false');
  unmount(r);
});

done();
