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
 * On web there is nothing to announce through, so the alert node is a polite live
 * region while the banner is visible.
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
const alertNode = (r: ReactTestRenderer) =>
  r.root.findAll(n => typeof n.type === 'string' && n.props.role === 'alert')[0];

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

// ------------------------------------------------------------------ web
const regionOf = (r: ReactTestRenderer) => r.root.findAll(n => n.props.role === 'status' && typeof n.type === 'string')[0];
const regionText = (r: ReactTestRenderer) => (regionOf(r).children as string[]).join('');
const wrapperOf = (r: ReactTestRenderer) => r.root.findAll(n => n.props.testID === 'offline-banner' && typeof n.type === 'string')[0];
const wait = (ms: number) => act(async () => { await new Promise(res => setTimeout(res, ms)); });

(async () => {
  fresh('web');
  const r = mount(false);
  check('web: a polite status region exists, empty, while online; the wrapper is aria-hidden', () => {
    assert.equal(regionOf(r).props.role, 'status');
    assert.equal(regionOf(r).props['aria-live'], 'polite');
    assert.equal(regionText(r), '');
    assert.equal(wrapperOf(r).props['aria-hidden'], true);
  });
  update(r, true);
  check('web: going offline un-hides the wrapper; the region is still empty on that render', () => {
    assert.equal(wrapperOf(r).props['aria-hidden'], false);
    assert.equal(regionText(r), '', 'filled only after a tick, so the live region sees the content change');
  });
  await wait(150);
  check('web: a moment later the region holds the banner text; nothing went through AccessibilityInfo', () => {
    assert.equal(regionText(r), 'offline.banner');
    assert.deepEqual(state.announcements, []);
  });
  update(r, false);
  check('web: back online clears the region and hides the wrapper again', () => {
    assert.equal(regionText(r), '');
    assert.equal(wrapperOf(r).props['aria-hidden'], true);
  });
  check('native: no status region is drawn', () => {
    fresh('android');
    assert.equal(regionOf(mount(false)), undefined);
  });
  done();
})();
