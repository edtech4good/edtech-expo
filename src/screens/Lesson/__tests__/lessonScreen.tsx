/**
 * LessonScreen's wiring (edtech-expo#143), rendered with react-test-renderer
 * over stand-ins for the player, the bar, the store and the hooks it reads:
 *  - a loaded status sets "everLoaded", and onError then posts nothing; an item
 *    that never loaded still posts the one-shot no-media completion;
 *  - the lesson is flagged mounted while open and the full-screen flag is
 *    cleared on unmount (useFullScreenCleanup is called);
 *  - after the full-screen switch a "loaded, no duration" status is ignored,
 *    and leaving saves the last good position with a numeric duration;
 *  - no player until the record has loaded with a real source for the item; a
 *    player error from an empty source, an unloaded record or a previous
 *    source or item is ignored and spends nothing of the one-shot completion;
 *  - a player with a real source that never reports loaded media within 60 s
 *    gets the message over it (no credit) while it keeps loading; a load
 *    removes the message; Retry remounts it and starts a new window; a load,
 *    an error, an item change and unmount all end the window;
 *  - the resume prompt opens when the screen opens (a stable record, the real
 *    arrival order).
 * Plain script run by `tsx` (package.json `test:fullscreen`).
 */
import '../../../components/practices/__tests__/nativeStubs';
import Module from 'node:module';
import assert from 'node:assert/strict';
import React from 'react';

const h = React.createElement;
const RN = require('react-native-web');
const Pass = (p: any) => h(RN.View, null, p.children);

let videoProps: any = null;
let barProps: any = null;
let layoutProps: any = null;
let videoMounts = 0;
const saves: unknown[][] = [];
let offline = false;
// What useLearning says about the item's record (the player-error checks leave it 'ready').
let learned: { source: string; loaded: boolean; item: string } = { source: 'http://media.test/clip.mp4', loaded: true, item: 'L1' };
let videoLive = 0;
let resumeProps: any = null;
let record: any = null; // a stable record object when set
// A clock for the 60 s stall window only: other timers are the real ones.
const STALL = 60000;
type FakeTimer = { fn: () => void; due: number; cleared: boolean; fired: boolean };
let fakeNow = 0;
let fakeTimers: FakeTimer[] = [];
const realSetTimeout = global.setTimeout;
const realClearTimeout = global.clearTimeout;
(global as any).setTimeout = (fn: () => void, ms?: number, ...rest: unknown[]) => {
  if (ms !== STALL) return (realSetTimeout as any)(fn, ms, ...rest);
  const t: FakeTimer = { fn, due: fakeNow + STALL, cleared: false, fired: false };
  fakeTimers.push(t);
  return t;
};
(global as any).clearTimeout = (h: any) => {
  if (h && typeof h === 'object' && 'due' in h) { h.cleared = true; return; }
  return (realClearTimeout as any)(h);
};
const pending = () => fakeTimers.filter(t => !t.cleared && !t.fired);
const advance = async (ms: number) => {
  fakeNow += ms;
  for (const t of pending()) if (t.due <= fakeNow) { t.fired = true; await act(async () => { t.fn(); }); }
};
const resetClock = () => { fakeNow = 0; fakeTimers = []; };
let liveStatus: any = { isLoaded: true, positionMillis: 7000, durationMillis: 20000, isPlaying: false };

const Video = React.forwardRef((props: any, ref: any) => {
  videoProps = props;
  React.useEffect(() => { videoMounts += 1; videoLive += 1; return () => { videoLive -= 1; }; }, []);
  React.useImperativeHandle(ref, () => ({
    getStatusAsync: async () => liveStatus,
    setPositionAsync: async () => liveStatus,
    playAsync: async () => liveStatus,
    pauseAsync: async () => liveStatus,
    replayAsync: async () => liveStatus,
    setVolumeAsync: async () => liveStatus,
  }));
  return null;
});

// The window and the nav shell the screen sits in; the checks at the end set them.
let win = { width: 0, height: 0 };
let nav = { isSidebar: false, isRail: false, hasPermanentNav: false };
let selected = { lessonlearningid: 'L1', lessonlearningname: 'A video' };
const extra: Record<string, unknown> = {
  'expo-av': { __esModule: true, Video, ResizeMode: { CONTAIN: 'contain' } },
  '@/components/kit/audio/audioManager': { audioManager: { stop: async () => undefined } },
  '@/components/ui/NavRail': { __esModule: true, NAV_RAIL_WIDTH: 88 },
  '@/components/ui/NavSidebar': { __esModule: true, NAV_SIDEBAR_WIDTH: 248 },
  '@/components': { __esModule: true, BlackVeil: Pass, Expanded: Pass, LayoutScrollView: (p: any) => { layoutProps = p; return h(RN.View, null, p.children); } },
  '@react-navigation/elements': { __esModule: true, useHeaderHeight: () => 0 },
  'styled-components/native': {
    __esModule: true,
    useTheme: () => ({ colors: { background: '#fff' } }),
  },
  './components/VideoControl': { __esModule: true, default: (p: any) => { barProps = p; return null; } },
  './components/ResumeVideoModal': { __esModule: true, default: (p: any) => { resumeProps = p; return null; } },
  './components/UnsupportedItemNotice': { __esModule: true, default: () => null },
  // The unavailable message is proved in videoUnavailableRender.tsx.
  '@/components/ui/ContentUnavailable': { __esModule: true, default: (p: any) => h('unavailable', p) },
  'expo-router': { __esModule: true, router: { back: () => undefined }, useNavigation: () => ({ setOptions: () => undefined }) },
  '@/redux': { __esModule: true, useAppSelector: (sel: any) => sel({}) },
  '@/redux/slices': { __esModule: true, getSelectedModule: () => selected },
  '@/constants/LearningItems': { __esModule: true, isLearningItemSupported: () => true },
  '@/models': { __esModule: true },
  'expo-status-bar': { __esModule: true, StatusBar: () => null },
  '@/services': {
    __esModule: true,
    OfflineBannerHeightContext: React.createContext(0),
    useLearning: () => ({
      fetch: () => undefined,
      source: learned.source,
      progress: 0,
      // Like the real one, a save before the record has loaded goes nowhere.
      saveProgress: async (...a: unknown[]) => { if (learned.loaded) saves.push(a); },
      learningResource: record ?? { lessonlearningid: learned.item },
      loaded: learned.loaded,
      status: 'ready',
      clear: async () => undefined,
    }),
    useSetting: () => ({}),
    useConnectivity: () => ({ isOffline: offline }),
    useDesign: () => ({ isCorporate: false }),
    useNavShell: () => nav,
    setVideoFullScreen: (v: boolean) => require('../../../services/videoFullScreen').setVideoFullScreen(v),
  },
};
const anyModule = Module as any;
const load = anyModule._load;
anyModule._load = function (request: string, ...rest: unknown[]) {
  if (request in extra) return extra[request];
  if (request === 'react-native') {
    const rn = load.call(this, request, ...rest);
    // RNW's Modal needs a DOM; a pass-through that renders its children is enough here.
    return new Proxy(rn, { get: (t, k) => (k === 'Modal' ? (p: any) => (p.visible ? h(RN.View, null, p.children) : null) : k === 'useWindowDimensions' ? () => win : t[k]) });
  }
  return load.call(this, request, ...rest);
};
// eslint-disable-next-line import/first
import TestRenderer, { act } from 'react-test-renderer';

const LessonScreen = require('../LessonScreen').default;
const { isVideoFullScreen } = require('../../../services/videoFullScreen');
const { isLessonMounted } = require('../../../services/lessonMounted');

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
const mount = async () => {
  saves.length = 0;
  let r!: TestRenderer.ReactTestRenderer;
  await act(async () => { r = TestRenderer.create(h(LessonScreen)); });
  return r;
};
const status = (s: any) => act(async () => { videoProps.onPlaybackStatusUpdate(s); });

const ANDROID_404 = 'com.google.android.exoplayer2.upstream.HttpDataSource$InvalidResponseCodeException: Response code: 404';
const ANDROID_UNREACHABLE = 'com.google.android.exoplayer2.upstream.HttpDataSource$HttpDataSourceException: Unable to connect to http://files.test/clip.mp4';
const ANDROID_FORMAT = 'com.google.android.exoplayer2.source.UnrecognizedInputFormatException: None of the available extractors';
const unavailable = (r: TestRenderer.ReactTestRenderer) => r.root.findAll(n => n.type === ('unavailable' as any));

const REAL = { source: 'http://media.test/clip.mp4', loaded: true, item: 'L1' };
const ENOENT = 'java.io.FileNotFoundException: /clip.mp4: open failed: ENOENT (No such file or directory)';
const CONNECT = 'java.io.IOException: java.util.concurrent.ExecutionException: java.net.ConnectException: Failed to connect to localhost/127.0.0.1:3171';
const rerender = (r: TestRenderer.ReactTestRenderer, next: typeof learned) => { learned = next; return act(async () => { r.update(h(LessonScreen)); }); };

(async () => {
  await check('a load error while offline: no credit, the needs-connection message with Back and Retry', async () => {
    offline = true;
    const r = await mount();
    await act(async () => { videoProps.onError(ANDROID_404); });
    assert.deepEqual(saves, [], 'nothing recorded');
    const m = unavailable(r);
    assert.equal(m.length, 1);
    assert.equal(m[0].props.reason, 'needsConnection');
    assert.equal(typeof m[0].props.onBack, 'function');
    assert.equal(typeof m[0].props.onRetry, 'function');
    await act(async () => { r.unmount(); });
    offline = false;
  });

  await check('an online network-type load error: no credit, the unavailable message', async () => {
    const r = await mount();
    await act(async () => { videoProps.onError(ANDROID_UNREACHABLE); });
    assert.deepEqual(saves, []);
    assert.equal(unavailable(r)[0].props.reason, 'unavailable');
    await act(async () => { r.unmount(); });
  });

  await check('a load error with no text (the web) is treated as a network failure: no credit', async () => {
    const r = await mount();
    await act(async () => { videoProps.onError(undefined); });
    assert.deepEqual(saves, []);
    assert.equal(unavailable(r).length, 1);
    await act(async () => { r.unmount(); });
  });

  await check('Retry on a load error brings the player back', async () => {
    const r = await mount();
    await act(async () => { videoProps.onError(ANDROID_UNREACHABLE); });
    assert.equal(unavailable(r).length, 1);
    await act(async () => { unavailable(r)[0].props.onRetry(); });
    assert.equal(unavailable(r).length, 0);
    await act(async () => { r.unmount(); });
  });

  for (const [label, error] of [['unrecognised format', ANDROID_FORMAT], ['parser error', 'com.google.android.exoplayer2.ParserException: bad']] as const) {
    await check(`an online ${label}: no credit (a captive portal answers 200 with HTML), the unavailable message`, async () => {
      const r = await mount();
      await act(async () => { videoProps.onError(error); });
      assert.deepEqual(saves, []);
      assert.equal(unavailable(r)[0].props.reason, 'unavailable');
      await act(async () => { r.unmount(); });
    });
  }

  await check('item A fails, then the selection changes to B: B opens with its player and no message', async () => {
    const r = await mount();
    await act(async () => { videoProps.onError(ANDROID_UNREACHABLE); });
    assert.equal(unavailable(r).length, 1);
    selected = { lessonlearningid: 'L2', lessonlearningname: 'Another video' };
    learned = { ...learned, item: 'L2' };
    await act(async () => { r.update(h(LessonScreen)); });
    assert.equal(unavailable(r).length, 0, 'no message carried over');
    await act(async () => { r.unmount(); });
    selected = { lessonlearningid: 'L1', lessonlearningname: 'A video' };
    learned = { ...learned, item: 'L1' };
  });

  await check('an online not-found load error: credited once, as today, and no message', async () => {
    const r = await mount();
    await act(async () => { videoProps.onError(ANDROID_404); });
    assert.deepEqual(saves, [[0, true, 0]]);
    assert.equal(unavailable(r).length, 0);
    await act(async () => { r.unmount(); });
  });

  await check('a record with no file at all still completes on open, with no message', async () => {
    learned = { source: '', loaded: true, item: 'L1' };
    const r = await mount();
    assert.deepEqual(saves, [[0, true, 0]]);
    assert.equal(unavailable(r).length, 0);
    await act(async () => { r.unmount(); });
    learned = { ...REAL };
  });

  await check('an item that never loaded: onError posts the one-shot no-media completion', async () => {
    const r = await mount();
    await act(async () => { videoProps.onError(ANDROID_404); videoProps.onError(ANDROID_404); });
    assert.deepEqual(saves, [[0, true, 0]]);
    await act(async () => { r.unmount(); });
  });

  await check('a player that loaded real media: onError posts nothing', async () => {
    const r = await mount();
    await status({ isLoaded: true, positionMillis: 1000, durationMillis: 20000, isPlaying: true });
    await act(async () => { videoProps.onError('network'); });
    assert.deepEqual(saves, []);
    await act(async () => { r.unmount(); });
  });

  await check('a "loaded" status with no duration (the web before any data) does not count as loaded', async () => {
    const r = await mount();
    await status({ isLoaded: true, positionMillis: 0, durationMillis: NaN, isPlaying: false });
    await act(async () => { videoProps.onError(ANDROID_404); });
    assert.deepEqual(saves, [[0, true, 0]]);
    await act(async () => { r.unmount(); });
  });

  await check('the lesson is flagged mounted while open; unmounting in full screen clears both flags', async () => {
    const r = await mount();
    assert.equal(isLessonMounted(), true);
    await act(async () => { barProps.onFullScreenPress(); await Promise.resolve(); await Promise.resolve(); });
    assert.equal(isVideoFullScreen(), true);
    await act(async () => { r.unmount(); });
    assert.equal(isVideoFullScreen(), false);
    assert.equal(isLessonMounted(), false);
  });

  await check('after the full-screen switch a no-duration status is ignored, and leaving saves a numeric duration', async () => {
    liveStatus = { isLoaded: true, positionMillis: 7000, durationMillis: 20000, isPlaying: false };
    const r = await mount();
    await status(liveStatus);
    await act(async () => { barProps.onFullScreenPress(); await Promise.resolve(); await Promise.resolve(); });
    // the remounted player after a network drop: loaded, but no duration, position 0
    await status({ isLoaded: true, positionMillis: 0, durationMillis: NaN, isPlaying: false });
    await act(async () => { r.unmount(); });
    await new Promise(res => setTimeout(res, 20));
    assert.deepEqual(saves, [[7000, false, 20000]]);
  });

  const flat = (st: any) => RN.StyleSheet.flatten(st);
  const inWindow = async (w: typeof win, n: typeof nav) => {
    win = w; nav = n;
    try { const r = await mount(); await act(async () => { r.unmount(); }); } finally { win = { width: 0, height: 0 }; nav = { isSidebar: false, isRail: false, hasPermanentNav: false }; }
  };
  const SIDEBAR = { isSidebar: true, isRail: false, hasPermanentNav: true };
  const RAIL = { isSidebar: false, isRail: true, hasPermanentNav: true };
  const NONE = { isSidebar: false, isRail: false, hasPermanentNav: false };

  await check('beside the sidebar (1600x900) the player and the bar take the room the sidebar leaves', async () => {
    await inWindow({ width: 1600, height: 900 }, SIDEBAR);
    assert.equal(flat(videoProps.style).width, 1352);
    assert.equal(barProps.availableWidth, 1352);
    assert.equal(barProps.placement, 'inline');
    assert.ok(flat(videoProps.style).height + 150 <= 900, 'the bar fits under the video');
    assert.equal(layoutProps.justifyContent, 'center', 'the block is centred');
  });

  await check('the width comes from the frozen shell, not the live window: a narrow window with the sidebar shell gives 752', async () => {
    await inWindow({ width: 1000, height: 700 }, SIDEBAR);
    assert.equal(flat(videoProps.style).width, 752);
    assert.equal(barProps.availableWidth, 752);
  });

  await check('a measured bar height resizes the video without remounting it', async () => {
    win = { width: 1600, height: 900 }; nav = SIDEBAR;
    try {
      const r = await mount();
      const before = flat(videoProps.style).height;
      const mounts = videoMounts;
      await act(async () => { barProps.onBarLayout(200); });
      assert.equal(flat(videoProps.style).height, 900 - 200, 'the video takes the room the measured bar leaves');
      assert.ok(flat(videoProps.style).height < before);
      assert.equal(videoMounts, mounts, 'a bar measure does not reload the video');
      await act(async () => { r.unmount(); });
    } finally { win = { width: 0, height: 0 }; nav = NONE; }
  });

  await check('beside the rail (1024x768) the player and the bar take the room the rail leaves', async () => {
    await inWindow({ width: 1024, height: 768 }, RAIL);
    assert.equal(flat(videoProps.style).width, 936);
    assert.equal(barProps.availableWidth, 936);
    assert.equal(barProps.placement, 'inline');
  });

  await check('a phone in portrait (390x844) is unchanged: full width, 16:9, bar stacked', async () => {
    await inWindow({ width: 390, height: 844 }, NONE);
    assert.equal(flat(videoProps.style).width, 390);
    assert.equal(flat(videoProps.style).height, 219);
    assert.equal(barProps.placement, 'inline');
    assert.equal(layoutProps.justifyContent, 'center');
  });

  await check('a phone in landscape (844x390) with no permanent nav (as on native) is unchanged: the whole window, bar over the video', async () => {
    await inWindow({ width: 844, height: 390 }, NONE);
    assert.equal(flat(videoProps.style).width, 844);
    assert.equal(flat(videoProps.style).height, 390);
    assert.equal(barProps.placement, 'overlay');
    assert.equal(layoutProps.justifyContent, 'flex-start');
  });

  // The player waits for the record; an early error spends nothing.
  await check('no player until the record has loaded with a source; an empty-source "not found" is ignored, then the real 404 credits exactly once', async () => {
    resetClock();
    learned = { source: '', loaded: false, item: 'L1' };
    const r = await mount();
    assert.equal(videoLive, 0, 'no player yet');
    assert.equal(unavailable(r).length, 0, 'no message either');
    // a player drawn for an empty source, as the old screen did
    await rerender(r, { ...REAL });
    const early = videoProps;
    await rerender(r, { source: '', loaded: false, item: 'L1' });
    assert.equal(videoLive, 0, 'the player is gone while the record is not loaded');
    await act(async () => { early.onError(ENOENT); });
    assert.deepEqual(saves, [], 'no credit');
    assert.equal(unavailable(r).length, 0, 'no message');
    await rerender(r, { ...REAL });
    assert.equal(videoLive, 1, 'the player is drawn for the real source');
    await act(async () => { videoProps.onError(ANDROID_404); videoProps.onError(ANDROID_404); });
    assert.deepEqual(saves, [[0, true, 0]], 'credited once: the early error spent nothing');
    assert.equal(unavailable(r).length, 0);
    await act(async () => { r.unmount(); });
    learned = { ...REAL };
  });

  await check('an empty-source error, then the real ConnectException: the message, no credit', async () => {
    learned = { ...REAL };
    const r = await mount();
    const early = videoProps;
    await rerender(r, { source: '', loaded: false, item: 'L1' });
    await act(async () => { early.onError(ENOENT); });
    assert.equal(unavailable(r).length, 0);
    await rerender(r, { ...REAL });
    await act(async () => { videoProps.onError(CONNECT); });
    assert.deepEqual(saves, []);
    assert.equal(unavailable(r)[0].props.reason, 'unavailable');
    await act(async () => { r.unmount(); });
  });

  await check('an early error does not spend the one-shot: a record with no file still completes once', async () => {
    learned = { ...REAL };
    const r = await mount();
    const early = videoProps;
    await rerender(r, { source: '', loaded: false, item: 'L1' });
    await act(async () => { early.onError(ENOENT); });
    await rerender(r, { source: '', loaded: true, item: 'L1' });
    assert.deepEqual(saves, [[0, true, 0]]);
    await act(async () => { r.unmount(); });
    learned = { ...REAL };
  });

  await check('an error while the record is being fetched again (same source, not loaded) is ignored and spends nothing', async () => {
    learned = { ...REAL };
    const r = await mount();
    const old = videoProps;
    await rerender(r, { ...REAL, loaded: false });
    assert.equal(videoLive, 0, 'no player while the record is not loaded');
    await act(async () => { old.onError(ANDROID_404); });
    assert.deepEqual(saves, []);
    await rerender(r, { ...REAL });
    await act(async () => { videoProps.onError(ANDROID_404); });
    assert.deepEqual(saves, [[0, true, 0]], 'the one-shot was still there');
    await act(async () => { r.unmount(); });
    learned = { ...REAL };
  });

  await check('an error from a previous source is ignored; the new source credits its own 404', async () => {
    learned = { ...REAL };
    const r = await mount();
    const old = videoProps;
    await rerender(r, { ...REAL, source: 'http://media.test/other.mp4' });
    await act(async () => { old.onError(ANDROID_404); });
    assert.deepEqual(saves, []);
    await act(async () => { videoProps.onError(ANDROID_404); });
    assert.deepEqual(saves, [[0, true, 0]]);
    await act(async () => { r.unmount(); });
    learned = { ...REAL };
  });

  await check('an error from a previous item (same file name) is ignored', async () => {
    learned = { ...REAL };
    const r = await mount();
    const old = videoProps;
    selected = { lessonlearningid: 'L2', lessonlearningname: 'Another video' };
    await rerender(r, { ...REAL, item: 'L2' });
    await act(async () => { old.onError(CONNECT); });
    assert.equal(unavailable(r).length, 0, 'no message from the old item');
    await act(async () => { old.onError(ANDROID_404); });
    assert.deepEqual(saves, [], 'no credit from the old item');
    await act(async () => { r.unmount(); });
    selected = { lessonlearningid: 'L1', lessonlearningname: 'A video' };
    learned = { ...REAL };
  });

  // The stall watchdog.
  await check('no load within 60 s: the message over the player, no credit', async () => {
    resetClock();
    const r = await mount();
    assert.equal(pending().length, 1, 'one window started');
    await advance(59999);
    assert.equal(unavailable(r).length, 0, 'none at 59.999 s');
    await advance(1);
    assert.equal(unavailable(r).length, 1);
    assert.equal(unavailable(r)[0].props.reason, 'unavailable');
    assert.equal(typeof unavailable(r)[0].props.onBack, 'function');
    assert.equal(videoLive, 1, 'the player stays mounted and loading underneath');
    assert.deepEqual(saves, []);
    await act(async () => { r.unmount(); });
  });

  await check('no load within 60 s while offline: the needs-connection message', async () => {
    resetClock();
    offline = true;
    const r = await mount();
    await advance(60000);
    assert.equal(unavailable(r)[0].props.reason, 'needsConnection');
    assert.deepEqual(saves, []);
    await act(async () => { r.unmount(); });
    offline = false;
  });

  await check('a load after the message removes it and gives no credit', async () => {
    resetClock();
    const r = await mount();
    await advance(60000);
    assert.equal(unavailable(r).length, 1);
    await status({ isLoaded: true, positionMillis: 0, durationMillis: 20000, isPlaying: false });
    assert.equal(unavailable(r).length, 0, 'the message is gone');
    assert.equal(videoLive, 1);
    assert.deepEqual(saves, [], 'no credit until a real completion');
    await act(async () => { r.unmount(); });
  });

  await check('loaded at 59 s: no message, and nothing left to fire', async () => {
    resetClock();
    const r = await mount();
    await advance(59000);
    await status({ isLoaded: true, positionMillis: 0, durationMillis: 20000, isPlaying: false });
    assert.equal(pending().length, 0, 'the window is closed');
    await advance(120000);
    assert.equal(unavailable(r).length, 0);
    assert.equal(videoLive, 1);
    await act(async () => { r.unmount(); });
  });

  await check('a stall after the media loaded is not watched: nothing starts or fires mid-play', async () => {
    resetClock();
    const r = await mount();
    await status({ isLoaded: true, positionMillis: 0, durationMillis: 20000, isPlaying: true });
    await status({ isLoaded: true, positionMillis: 5000, durationMillis: 20000, isPlaying: false, isBuffering: true });
    await advance(240000);
    assert.equal(unavailable(r).length, 0);
    assert.deepEqual(saves, []);
    await act(async () => { r.unmount(); });
  });

  await check('Retry after a stall remounts the player and starts a fresh 60 s window; Back leaves', async () => {
    resetClock();
    const r = await mount();
    await advance(60000);
    assert.equal(unavailable(r).length, 1);
    assert.equal(pending().length, 0);
    const mounts = videoMounts;
    await act(async () => { unavailable(r)[0].props.onRetry(); });
    assert.equal(unavailable(r).length, 0);
    assert.equal(videoMounts, mounts + 1, 'a fresh player');
    assert.equal(videoLive, 1);
    assert.equal(pending().length, 1, 'a new window');
    await advance(59999);
    assert.equal(unavailable(r).length, 0, 'the old window is not reused');
    await advance(1);
    assert.equal(unavailable(r).length, 1);
    assert.deepEqual(saves, []);
    await act(async () => { r.unmount(); });
  });

  await check('a 404 credit after a stall clears the message', async () => {
    resetClock();
    const r = await mount();
    await advance(60000);
    assert.equal(unavailable(r).length, 1);
    await act(async () => { videoProps.onError(ANDROID_404); });
    assert.deepEqual(saves, [[0, true, 0]], 'credited as a missing file');
    assert.equal(unavailable(r).length, 0, 'the message is gone');
    await act(async () => { r.unmount(); });
  });

  await check('the stall message stays hidden in full screen', async () => {
    resetClock();
    const r = await mount();
    await advance(60000);
    assert.equal(unavailable(r).length, 1);
    await act(async () => { barProps.onFullScreenPress(); await Promise.resolve(); await Promise.resolve(); });
    assert.equal(isVideoFullScreen(), true);
    assert.equal(unavailable(r).length, 0, 'no message over the full-screen player');
    await act(async () => { r.unmount(); });
  });

  await check('item A stalls, then the selection changes to B: B opens with no message', async () => {
    resetClock();
    const r = await mount();
    await advance(60000);
    assert.equal(unavailable(r).length, 1);
    selected = { lessonlearningid: 'L2', lessonlearningname: 'Another video' };
    await rerender(r, { ...REAL, item: 'L2' });
    assert.equal(unavailable(r).length, 0, 'the old item\'s message is gone');
    assert.equal(videoLive, 1);
    await act(async () => { r.unmount(); });
    selected = { lessonlearningid: 'L1', lessonlearningname: 'A video' };
    learned = { ...REAL };
  });

  await check('an error ends the window; unmount ends it', async () => {
    resetClock();
    let r = await mount();
    await act(async () => { videoProps.onError(CONNECT); });
    assert.equal(pending().length, 0);
    await act(async () => { r.unmount(); });
    resetClock();
    r = await mount();
    assert.equal(pending().length, 1);
    await act(async () => { r.unmount(); });
    assert.equal(pending().length, 0, 'cleared on unmount');
  });

  await check('an item change ends the old window and starts a new one', async () => {
    resetClock();
    const r = await mount();
    const first = pending()[0];
    selected = { lessonlearningid: 'L2', lessonlearningname: 'Another video' };
    await rerender(r, { ...REAL, source: 'http://media.test/two.mp4', item: 'L2' });
    assert.equal(first.cleared, true, 'the old window is cleared');
    assert.equal(pending().length, 1, 'a new one');
    await advance(59999);
    assert.equal(unavailable(r).length, 0);
    await advance(1);
    assert.equal(unavailable(r).length, 1);
    await act(async () => { r.unmount(); });
    selected = { lessonlearningid: 'L1', lessonlearningname: 'A video' };
    learned = { ...REAL };
  });

  await check('a record with no file starts no window', async () => {
    resetClock();
    learned = { source: '', loaded: true, item: 'L1' };
    const r = await mount();
    assert.equal(pending().length, 0);
    await act(async () => { r.unmount(); });
    learned = { ...REAL };
  });

  await check('the resume prompt opens when the screen opens (stable record, source then record then loaded)', async () => {
    resetClock();
    record = { lessonlearningid: 'L1', lessonlearningname: 'A video', studentlearningprogress: { progress: 10000 } };
    learned = { source: '', loaded: false, item: 'L1' };
    resumeProps = null;
    const r = await mount();
    await rerender(r, { source: 'http://media.test/clip.mp4', loaded: false, item: 'L1' });
    await rerender(r, { source: 'http://media.test/clip.mp4', loaded: false, item: 'L1' });
    assert.equal(resumeProps.visible, false, 'not before the player exists');
    await rerender(r, { ...REAL });
    assert.equal(videoLive, 1);
    assert.equal(resumeProps.visible, true, 'the prompt is up with no further render');
    await act(async () => { r.unmount(); });
    record = null;
    learned = { ...REAL };
  });

  console.log(`${passed} checks passed`);
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
