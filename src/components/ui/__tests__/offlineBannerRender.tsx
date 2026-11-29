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

const Banner = () => require('../OfflineBanner').default;
const { offlineSpellEnded } = require('../offlineAnnouncement');

const mount = (visible: boolean, extraProps: Record<string, unknown> = {}) =>
  render(h(Banner(), { visible, ...extraProps }));
const update = (r: ReactTestRenderer, visible: boolean, extraProps: Record<string, unknown> = {}) =>
  act(() => r.update(h(Banner(), { visible, ...extraProps })));
const fresh = (os: string) => {
  state.os = os;
  state.announcements.length = 0;
  offlineSpellEnded();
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
check('web: nothing is announced through AccessibilityInfo; the alert node is a polite live region while visible', () => {
  fresh('web');
  const r = mount(false);
  assert.equal(alertNode(r).props['aria-live'], undefined, 'hidden: no live region');
  update(r, true);
  assert.deepEqual(state.announcements, []);
  assert.equal(alertNode(r).props['aria-live'], 'polite');
});

done();
