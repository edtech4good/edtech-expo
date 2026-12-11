/**
 * The video screen when the learning item's record could not be fetched,
 * rendered with react-test-renderer over stand-ins for the player, the store
 * and the hooks (as lessonScreen.tsx does) and the REAL ContentUnavailable:
 *  - 'needsConnection' and 'unavailable' each draw the message with the
 *    `screen.offline.<reason>` string, and no player;
 *  - Back leaves the screen on the first tap; Retry fetches again;
 *  - while loading there is neither the message nor a player; once the record
 *    has a real source the player shows and the message does not.
 * Plain script run by `tsx` (package.json `test:offlinepolish`).
 */
import '../../../components/practices/__tests__/nativeStubs';
import Module from 'node:module';
import assert from 'node:assert/strict';
import React from 'react';

const h = React.createElement;
const RN = require('react-native-web');
const Pass = (p: any) => h(RN.View, null, p.children);

const world = { status: 'loading' as string, fetches: 0, backs: 0, record: false };
let videoDrawn = 0;
const Video = React.forwardRef((_props: any, _ref: any) => {
  videoDrawn += 1;
  return null;
});
const nav = { isSidebar: false, isRail: false, hasPermanentNav: false };
const selected = { lessonlearningid: 'L1', lessonlearningname: 'A video' };
const THEME = {
  colors: { background: '#fff', onBackground: '#000' },
  layouts: { pageHorizontalPadding: 20, large: 24, medium: 16 },
};
const extra: Record<string, unknown> = {
  'expo-av': { __esModule: true, Video, ResizeMode: { CONTAIN: 'contain' } },
  'react-i18next': { __esModule: true, useTranslation: () => ({ t: (k: string) => k }) },
  '@/components/kit/audio/audioManager': { audioManager: { stop: async () => undefined } },
  '@/components/ui/NavRail': { __esModule: true, NAV_RAIL_WIDTH: 88 },
  '@/components/ui/NavSidebar': { __esModule: true, NAV_SIDEBAR_WIDTH: 248 },
  '@/components/ui': {
    __esModule: true,
    // The button stand-in keeps every prop so the test can press it.
    AppButton: (p: any) => h('appbutton', p),
  },
  '@/components': { __esModule: true, LayoutScrollView: (p: any) => h(RN.View, null, p.children) },
  '@react-navigation/elements': { __esModule: true, useHeaderHeight: () => 0 },
  'styled-components/native': { __esModule: true, useTheme: () => THEME },
  './components/VideoControl': { __esModule: true, default: () => null },
  './components/ResumeVideoModal': { __esModule: true, default: () => null },
  './components/UnsupportedItemNotice': { __esModule: true, default: () => null },
  'expo-router': {
    __esModule: true,
    router: { back: () => { world.backs += 1; } },
    useNavigation: () => ({ setOptions: () => undefined }),
  },
  '@/redux': { __esModule: true, useAppSelector: (sel: any) => sel({}) },
  '@/redux/slices': { __esModule: true, getSelectedModule: () => selected },
  '@/constants/LearningItems': { __esModule: true, isLearningItemSupported: () => true },
  '@/models': { __esModule: true },
  'expo-status-bar': { __esModule: true, StatusBar: () => null },
  '@/services': {
    __esModule: true,
    OfflineBannerHeightContext: React.createContext(0),
    useLearning: () => ({
      fetch: () => { world.fetches += 1; },
      source: world.record ? 'http://media.test/clip.mp4' : '',
      progress: 0,
      saveProgress: async () => undefined,
      learningResource: world.record ? { lessonlearningid: 'L1' } : undefined,
      loaded: world.record,
      status: world.status,
      clear: async () => undefined,
    }),
    useSetting: () => ({}),
    useConnectivity: () => ({ isOffline: false }),
    useDesign: () => ({ isCorporate: false }),
    useNavShell: () => nav,
    useTypeRole: () => ({ fontFamily: 'NotoSansKhmer', fontSize: 20, lineHeight: 26 }),
    setVideoFullScreen: () => undefined,
  },
};
const anyModule = Module as any;
const load = anyModule._load;
anyModule._load = function (request: string, ...rest: unknown[]) {
  if (request in extra) return extra[request];
  if (request === 'react-native') {
    const rn = load.call(this, request, ...rest);
    return new Proxy(rn, {
      get: (t, k) => (k === 'Modal' ? (p: any) => (p.visible ? h(RN.View, null, p.children) : null) : k === 'useWindowDimensions' ? () => ({ width: 390, height: 800 }) : t[k]),
    });
  }
  return load.call(this, request, ...rest);
};
// eslint-disable-next-line import/first
import TestRenderer, { act } from 'react-test-renderer';

const LessonScreen = require('../LessonScreen').default;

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
const mount = async (status: string) => {
  world.status = status;
  world.record = status === 'ready';
  world.fetches = 0;
  world.backs = 0;
  videoDrawn = 0;
  let r!: TestRenderer.ReactTestRenderer;
  await act(async () => { r = TestRenderer.create(h(LessonScreen)); });
  return r;
};
const find = (r: TestRenderer.ReactTestRenderer, id: string) => r.root.findAll(n => n.props?.testID === id);
const button = (r: TestRenderer.ReactTestRenderer, id: string) =>
  find(r, id).filter(n => n.type === ('appbutton' as any))[0];
const textOf = (n: any): string => (n.children as any[]).map(c => (typeof c === 'string' ? c : textOf(c))).join('');

(async () => {
  for (const reason of ['needsConnection', 'unavailable']) {
    await check(`${reason}: the message is drawn with its own string, and no player`, async () => {
      const r = await mount(reason);
      assert.equal(find(r, 'video-unavailable').length > 0, true);
      assert.equal(textOf(find(r, 'video-unavailable-message')[0]), `screen.offline.${reason}`);
      assert.equal(videoDrawn, 0, 'the player is not drawn');
      await act(async () => { r.unmount(); });
    });
  }

  await check('Back leaves the screen on the first tap', async () => {
    const r = await mount('needsConnection');
    const back = button(r, 'video-unavailable-back');
    assert.equal(back.props.label, 'button.back');
    await act(async () => { back.props.onPress(); });
    assert.equal(world.backs, 1);
    await act(async () => { r.unmount(); });
  });

  await check('Retry fetches the item again', async () => {
    const r = await mount('unavailable');
    const before = world.fetches;
    const retry = button(r, 'video-unavailable-retry');
    assert.equal(retry.props.label, 'screen.myProgress.retry');
    await act(async () => { retry.props.onPress(); });
    assert.equal(world.fetches, before + 1);
    await act(async () => { r.unmount(); });
  });

  await check('loading: no message and no player yet (the player waits for the record)', async () => {
    const r = await mount('loading');
    assert.equal(find(r, 'video-unavailable').length, 0);
    assert.equal(videoDrawn, 0);
    await act(async () => { r.unmount(); });
  });

  await check('ready with a real source: the player is drawn and the message is not', async () => {
    const r = await mount('ready');
    assert.equal(find(r, 'video-unavailable').length, 0);
    assert.equal(videoDrawn > 0, true);
    await act(async () => { r.unmount(); });
  });

  console.log(`\nvideoUnavailableRender: ${passed} checks passed`);
  process.exit(0);
})().catch(e => {
  console.error(e);
  process.exit(1);
});
