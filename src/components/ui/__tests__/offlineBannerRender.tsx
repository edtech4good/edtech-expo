/**
 * The offline banner is spoken when it appears (re-check lead 2).
 *
 * A role of "alert" alone is not spoken on Android when a node that was hidden
 * shows up. On native the banner now says its own text through
 * AccessibilityInfo.announceForAccessibility, once per offline spell:
 *   - never at launch while online,
 *   - once when the connection drops,
 *   - not again on a re-render, a language switch, a second mounted banner (every
 *     learner route holds one and stacked routes stay mounted) or a screen opened
 *     while still offline,
 *   - again for the next drop after the connection came back.
 * On web ONE app-wide polite status region (OfflineAnnouncerRegion, mounted once in
 * the learner layout) is filled a tick after the spell starts and cleared when it
 * ends; banners draw no region of their own and carry no alert role.
 *
 * Renders the REAL OfflineBanner (see a11yHarness.ts), with Platform.OS and
 * announceForAccessibility replaced by recording stand-ins.
 *
 * Plain script run by `tsx` (package.json `test:dialogs`). Exits non-zero on
 * the first failure.
 */
import React from 'react';
import { act, assert, check, done, extra, h, hostWithText, render, services, state } from './a11yHarness';
import type { ReactTestRenderer } from './a11yHarness';

// The kids banner takes its text size from useTypeRole('caption'); this stand-in
// returns whatever the test sets, and records which roles were asked for.
const captionCalls: string[] = [];
services.useTypeRole = (role: string) => {
  captionCalls.push(role);
  return state.captionType;
};
state.captionType = { fontFamily: 'NotoSansKhmer', fontSize: 14, lineHeight: 20 };

// Words. By default the stand-in t returns the key, as the other checks expect. A check
// that sets state.realWords gets the real sentence from the locale file for the current
// language, so the exact words are asserted, not just the key.
const messages: Record<string, any> = {
  en: require('../../../locales/en.json'),
  km: require('../../../locales/km.json'),
};
const realT = (key: string) => {
  const found = key.split('.').reduce((o: any, k) => o?.[k], messages[state.language === 'km' ? 'km' : 'en']);
  return typeof found === 'string' ? found : key;
};
extra['react-i18next'] = {
  __esModule: true,
  useTranslation: () => ({ t: state.realWords ? realT : (key: string) => key }),
};
const SENTENCE_KM: string = messages.km.offline.banner;
const SENTENCE_EN: string = messages.en.offline.banner;

const unmount = (r: ReactTestRenderer) => act(() => r.unmount());
const Banner = () => require('../OfflineBanner').default;
const { resetOfflineAnnouncement } = require('../offlineAnnouncement');

const mount = (visible: boolean, extraProps: Record<string, unknown> = {}) =>
  render(h(Banner(), { visible, ...extraProps }));
const update = (r: ReactTestRenderer, visible: boolean, extraProps: Record<string, unknown> = {}) =>
  act(() => r.update(h(Banner(), { visible, ...extraProps })));
const fresh = (os: string) => {
  state.os = os;
  state.announcements.length = 0;
  resetOfflineAnnouncement();
};

check('native: mounting online announces nothing', () => {
  fresh('android');
  mount(false);
  assert.deepEqual(state.announcements, []);
});
check('native: going offline announces the banner text once', () => {
  fresh('android');
  const r = mount(false);
  update(r, true);
  assert.deepEqual(state.announcements, ['offline.banner']);
});
check('native: a re-render and a prop change while offline announce nothing more', () => {
  fresh('android');
  const r = mount(false);
  update(r, true);
  update(r, true);
  update(r, true, { topInset: 24 });
  assert.equal(state.announcements.length, 1);
});
check('native: a language switch while offline does not announce again', () => {
  fresh('android');
  const r = mount(false);
  update(r, true);
  state.language = 'km';
  update(r, true, { message: 'a translated line' });
  state.language = 'en';
  assert.equal(state.announcements.length, 1);
});
check('native: a second banner (stacked screen) turning visible stays quiet', () => {
  fresh('android');
  const a = mount(false);
  const b = mount(false);
  update(a, true);
  update(b, true);
  assert.equal(state.announcements.length, 1);
});
check('native: a screen opened while still offline mounts hidden, then visible, and stays quiet', () => {
  fresh('android');
  const a = mount(false);
  update(a, true);
  const later = mount(false); // native starts online until NetInfo answers
  update(later, true);
  assert.equal(state.announcements.length, 1);
});
check('native: back online, then offline again, announces again', () => {
  fresh('android');
  const r = mount(false);
  update(r, true);
  update(r, false);
  update(r, true);
  assert.equal(state.announcements.length, 2);
});
check('native: launching already offline announces once', () => {
  fresh('ios');
  mount(true);
  assert.deepEqual(state.announcements, ['offline.banner']);
});
check('native: the announcement is the banner text a caller passes in', () => {
  fresh('android');
  const r = mount(false, { message: 'No connection' });
  update(r, true, { message: 'No connection' });
  assert.deepEqual(state.announcements, ['No connection']);
});
check('native: every visible banner unmounts while offline (logout), then a new offline spell announces again', () => {
  fresh('android');
  const first = mount(false);
  update(first, true);
  unmount(first); // e.g. logout to Login, which has no banner
  const next = mount(false);
  update(next, true);
  assert.equal(state.announcements.length, 2);
});
check('native: one of two visible banners unmounting does not end the spell', () => {
  fresh('android');
  const a = mount(false);
  const b = mount(false);
  update(a, true);
  update(b, true);
  unmount(a);
  const c = mount(false);
  update(c, true);
  assert.equal(state.announcements.length, 1);
});

check('native: a visible, b visible then hidden then unmounted, c shows: still one announcement', () => {
  fresh('android');
  const a = mount(false);
  update(a, true);
  const b = mount(false);
  update(b, true);
  update(b, false);
  unmount(b); // b was already hidden: it must not count as leaving the spell again
  const c = mount(false);
  update(c, true);
  assert.equal(state.announcements.length, 1);
});
check('native keeps role=alert; web has none on the banner node', () => {
  fresh('android');
  assert.ok(mount(false).root.findAll(n => typeof n.type === 'string' && n.props.role === 'alert')[0]);
  fresh('web');
  assert.equal(mount(false).root.findAll(n => typeof n.type === 'string' && n.props.role === 'alert').length, 0);
});

// ------------------------------------------------------------------ kids
// Kids learners get the same banner, under the same header, and the frame publishes
// its height for the layouts that subtract it. Corporate cases above are unchanged.
const { OfflineBannerHeightContext } = require('../../../services/offlineBannerHeight');
const Frame = () => require('../OfflineBannerFrame').default;
const { BANNER_HEIGHT } = require('../OfflineBanner');
services.useConnectivity = () => ({ isOffline: state.offline });
services.OfflineBannerHeightContext = OfflineBannerHeightContext;
const Probe = () =>
  h('span', { 'data-probe': 'height' }, String(React.useContext(OfflineBannerHeightContext)));
const bannerNodes = (r: ReactTestRenderer) =>
  r.root.findAll(n => n.props.testID === 'offline-banner' && typeof n.type === 'string');
const published = (r: ReactTestRenderer) =>
  Number(r.root.findAll(n => n.props['data-probe'] === 'height' && typeof n.type === 'string')[0].children.join(''));
const frameWith = (offline: boolean) => {
  state.offline = offline;
  return render(h(Frame(), null, h(Probe)));
};
const fontOf = (r: ReactTestRenderer) =>
  r.root.findAll(n => n.props?.style && typeof n.props.style === 'object' && 'fontSize' in n.props.style && 'color' in n.props.style)[0].props.style;
state.isCorporate = false;

check('kids: offline shows the banner with the exact Khmer sentence in a Khmer interface', () => {
  fresh('android');
  state.realWords = true;
  state.language = 'km';
  const r = render(h(Banner(), { visible: true }));
  assert.equal(bannerNodes(r)[0].props['aria-hidden'], false);
  hostWithText(r, SENTENCE_KM);
  state.language = 'en';
  state.realWords = false;
});
check('kids: offline shows the banner with the exact English sentence in an English interface', () => {
  fresh('android');
  state.realWords = true;
  const r = render(h(Banner(), { visible: true }));
  assert.equal(bannerNodes(r)[0].props['aria-hidden'], false);
  hostWithText(r, SENTENCE_EN);
  state.realWords = false;
});
check('kids frame: offline shows the banner in place with the sentence, in both languages', () => {
  for (const lang of ['en', 'km']) {
    fresh('android');
    state.realWords = true;
    state.language = lang;
    state.isCorporate = false;
    const r = frameWith(true);
    assert.equal(bannerNodes(r)[0].props['aria-hidden'], false);
    hostWithText(r, lang === 'km' ? SENTENCE_KM : SENTENCE_EN);
  }
  state.language = 'en';
  state.realWords = false;
});
check('kids frame: online keeps the banner hidden', () => {
  fresh('android');
  state.isCorporate = false;
  const r = frameWith(false);
  assert.equal(bannerNodes(r)[0].props['aria-hidden'], true);
});
check('the frame: the content sits in its own flex:1 box, a sibling of the banner, for both designs', () => {
  const Child = () => h('span', { 'data-child': 'yes' });
  const BannerType = require('../OfflineBanner').default;
  for (const corporate of [true, false]) {
    fresh('android');
    state.isCorporate = corporate;
    state.offline = true;
    const r = render(h(Frame(), null, h(Child)));
    const banner: any = r.root.findAll(n => n.type === BannerType)[0];
    const child: any = r.root.findAll(n => n.type === Child)[0];
    let box: any = child.parent;
    while (box && !(box.props.style && box.props.style.flex === 1)) box = box.parent;
    assert.ok(box, 'no flex:1 box above the content');
    assert.equal(box.findAll((n: any) => n === banner).length, 0, 'the content box holds the banner');
    assert.equal(banner.parent.findAll((n: any) => n === box).length, 1, 'the content box is not beside the banner');
  }
  state.isCorporate = false;
});
check('kids: online shows no banner and the frame publishes 0', () => {
  fresh('android');
  const r = frameWith(false);
  assert.equal(bannerNodes(r)[0].props['aria-hidden'], true);
  assert.equal(published(r), 0);
});
check('kids: offline the frame publishes the measured height, and a new onLayout height replaces it', () => {
  fresh('android');
  const r = frameWith(true);
  assert.equal(published(r), BANNER_HEIGHT);
  const content = r.root.findAll(n => typeof n.props.onLayout === 'function')[0];
  act(() => content.props.onLayout({ nativeEvent: { layout: { height: 52 } } }));
  assert.equal(published(r), 52);
});
check('kids: the text size and line height come from useTypeRole(caption), in each language and width', () => {
  fresh('android');
  captionCalls.length = 0;
  state.captionType = { fontFamily: 'NotoSansKhmer', fontSize: 14, lineHeight: 20 };
  const en = render(h(Banner(), { visible: true }));
  assert.equal(fontOf(en).fontSize, 14);
  assert.equal(fontOf(en).lineHeight, 20);
  state.language = 'km';
  state.captionType = { fontFamily: 'NotoSansKhmer', fontSize: 14, lineHeight: 24 };
  const km = render(h(Banner(), { visible: true }));
  assert.equal(fontOf(km).fontSize, 14);
  assert.equal(fontOf(km).lineHeight, 24);
  state.captionType = { fontFamily: 'NotoSansKhmer', fontSize: 16, lineHeight: 28 };
  const tablet = render(h(Banner(), { visible: true }));
  assert.equal(fontOf(tablet).fontSize, 16);
  assert.equal(fontOf(tablet).lineHeight, 28);
  state.language = 'en';
  assert.ok(captionCalls.length > 0 && captionCalls.every(role => role === 'caption'), 'asked for roles: ' + captionCalls.join(','));
});
check('corporate text size is unchanged (12 with no line height in English, 13 on 20 in Khmer) whatever the caption role says', () => {
  state.isCorporate = true;
  fresh('android');
  state.captionType = { fontFamily: 'NotoSansKhmer', fontSize: 16, lineHeight: 28 };
  const en = render(h(Banner(), { visible: true }));
  assert.equal(fontOf(en).fontSize, 12);
  assert.equal(fontOf(en).lineHeight, undefined);
  state.language = 'km';
  const km = render(h(Banner(), { visible: true }));
  assert.equal(fontOf(km).fontSize, 13);
  assert.equal(fontOf(km).lineHeight, 20);
  state.language = 'en';
  state.isCorporate = false;
});

// ------------------------------------------------------------------ native layout
// Native never gives a child in the flow more height than its parent has; only a
// child taken out of the flow measures its own.
const measuredAsNative = (row: Record<string, any>, boxHeight: number, natural: number) => {
  const outOfFlow = row.position === 'absolute' && row.height === undefined && row.bottom === undefined;
  return outOfFlow ? natural : Math.min(natural, boxHeight);
};
const flat = (s: any): Record<string, any> => (Array.isArray(s) ? Object.assign({}, ...s.map(flat)) : (s ?? {}));
/** Renders the frame with shared values and animated styles that work, so the box height can be read. */
const nativeFrame = (offline: boolean) => {
  state.os = 'android';
  state.offline = offline;
  const reanimated = extra['react-native-reanimated'] as any;
  const Fresh = () => React.createElement(Frame(), null, h(Probe));
  const element = h(Fresh);
  reanimated.useSharedValue = (v: unknown) => React.useRef({ value: v }).current;
  reanimated.useAnimatedStyle = (f: () => unknown) => f();
  const r = render(element);
  /** The box's height follows the shared value on the render after the effect. */
  const settle = () => act(() => r.update(h(Fresh)));
  const rowProps = () => r.root.findAll(n => typeof n.props.onLayout === 'function' && n.props.style?.paddingBottom === 10)[0].props;
  const box = () =>
    flat(r.root.findAll(n => n.props.testID === 'offline-banner' && n.props.style)[0].props.style);
  const layout = (natural: number) => {
    const height = measuredAsNative(flat(rowProps().style), Number(box().height), natural);
    act(() => rowProps().onLayout({ nativeEvent: { layout: { height } } }));
    settle();
  };
  return { r, box, layout, rowStyle: () => flat(rowProps().style), settle };
};

check('native: the measured row does not take its height from the box around it', () => {
  for (const corporate of [true, false]) {
    fresh('android');
    state.isCorporate = corporate;
    const f = nativeFrame(true);
    const row = f.rowStyle();
    assert.equal(row.position, 'absolute');
    assert.deepEqual([row.top, row.left, row.right], [0, 0, 0]);
    assert.equal(row.height, undefined);
    assert.equal(row.bottom, undefined);
    assert.equal(f.box().overflow, 'hidden');
  }
  state.isCorporate = false;
});
check('native: a two-line sentence makes the box as tall as it needs, and the screens are told', () => {
  for (const corporate of [true, false]) {
    fresh('android');
    state.isCorporate = corporate;
    const f = nativeFrame(true);
    assert.equal(f.box().height, BANNER_HEIGHT);
    f.layout(60);
    assert.equal(f.box().height, 60);
    assert.equal(published(f.r), 60);
    // Another language, a shorter line: the box follows it back.
    f.layout(36);
    assert.equal(f.box().height, 36);
    assert.equal(published(f.r), 36);
  }
  state.isCorporate = false;
});
check('the row makes room for the status bar when it is given the inset', () => {
  // The lesson page has no header: without the inset the sentence sits under the status bar.
  for (const corporate of [true, false]) {
    fresh('android');
    state.isCorporate = corporate;
    const rows = (topInset?: number) =>
      render(h(Banner(), { visible: true, ...(topInset === undefined ? {} : { topInset }) })).root.findAll(
        n => typeof n.props.onLayout === 'function' && n.props.style?.paddingBottom === 10,
      )[0].props.style;
    assert.equal(rows().paddingTop, 10);
    assert.equal(rows(24).paddingTop, 34);
  }
  state.isCorporate = false;
});
check('native: hidden, the box stays 0 and the screens are told 0, whatever the row measures', () => {
  fresh('android');
  const f = nativeFrame(false);
  assert.equal(f.box().height, 0);
  f.layout(60);
  assert.equal(f.box().height, 0);
  assert.equal(published(f.r), 0);
});


state.isCorporate = true;

// ------------------------------------------------------------------ web
const Region = () => require('../OfflineAnnouncerRegion').default;
const regionsIn = (rs: ReactTestRenderer[]) =>
  rs.flatMap(r => r.root.findAll(n => n.props.role === 'status' && typeof n.type === 'string'));
const regionText = (rs: ReactTestRenderer[]) => regionsIn(rs).map(n => (n.children as string[]).join(''));
const wrapperOf = (r: ReactTestRenderer) => r.root.findAll(n => n.props.testID === 'offline-banner' && typeof n.type === 'string')[0];
const wait = (ms: number) => act(async () => { await new Promise(res => setTimeout(res, ms)); });

(async () => {
  fresh('web');
  const region = render(h(Region()));
  const all = [region];
  const a = mount(false);
  all.push(a);
  check('web: exactly one status region, polite and empty, while online; the banner wrapper is aria-hidden', () => {
    assert.deepEqual(regionText(all), ['']);
    assert.equal(regionsIn(all)[0].props['aria-live'], 'polite');
    assert.equal(wrapperOf(a).props['aria-hidden'], true);
  });
  update(a, true);
  check('web: going offline un-hides the wrapper; the region is still empty on that render', () => {
    assert.equal(wrapperOf(a).props['aria-hidden'], false);
    assert.deepEqual(regionText(all), ['']);
  });
  await wait(150);
  check('web: a moment later the one region holds the text; nothing went through AccessibilityInfo', () => {
    assert.deepEqual(regionText(all), ['offline.banner']);
    assert.deepEqual(state.announcements, []);
  });
  // A screen opened while offline: its banner mounts already visible (navigator.onLine).
  const sets: string[] = [];
  const spy = require('../offlineAnnouncement').registerOfflineRegion((t: string) => sets.push(t));
  const b = mount(true);
  all.push(b);
  await wait(150);
  spy();
  check('web: a screen opened while offline stays quiet (the region is not touched: no clear, no refill)', () => {
    assert.deepEqual(sets, []);
    assert.deepEqual(regionText(all), ['offline.banner']);
    assert.equal(regionsIn(all).length, 1);
  });
  update(a, false);
  update(b, false);
  check('web: back online clears the region and hides the wrappers', () => {
    assert.deepEqual(regionText(all), ['']);
    assert.equal(wrapperOf(a).props['aria-hidden'], true);
  });
  // Count how often the region is (re)filled from here on.
  const fills: string[] = [];
  const reg = require('../offlineAnnouncement');
  const stop = reg.registerOfflineRegion((t: string) => { if (t) fills.push(t); });
  update(a, true);
  update(b, true); // loss with a stacked screen: both banners turn visible together
  await wait(150);
  check('web: a loss with a stacked screen speaks once', () => {
    assert.deepEqual(fills, ['offline.banner']);
  });
  update(a, false);
  update(b, false);
  update(a, true);
  await wait(150);
  check('web: back online, then offline again, speaks again', () => {
    assert.deepEqual(fills, ['offline.banner', 'offline.banner']);
  });
  stop();
  check('native: no region is drawn by the region component', () => {
    fresh('android');
    assert.deepEqual(regionText([render(h(Region()))]), []);
  });
  done();
})();
