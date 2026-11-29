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
import { act, assert, check, done, h, render, state } from './a11yHarness';
import type { ReactTestRenderer } from './a11yHarness';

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
