/**
 * Logging out asks first (A-15, decision C).
 *
 * Every corporate sign-out control (the phone Profile header button, the
 * tablet rail's logout, the desktop sidebar's logout) only OPENS a "Log out?"
 * dialog. The session ends on its "Log out" button alone: Cancel, Android Back
 * (the Modal's onRequestClose) and nothing else leave it signed in. The
 * confirm button is the destructive variant.
 *
 * Renders the REAL controls and dialog (see a11yHarness.ts); the logout
 * function is a counter.
 *
 * Plain script run by `tsx` (package.json `test:logoutconfirm`). Exits non-zero
 * on the first failure.
 */
import { act, assert, check, done, extra, h, render, services, state } from './a11yHarness';
import type { ReactTestRenderer } from './a11yHarness';

extra['@expo/vector-icons'] = {
  __esModule: true,
  MaterialIcons: (p: any) => h('icon', p),
  MaterialCommunityIcons: (p: any) => h('icon', p),
};
extra['@/assets_edtech'] = { __esModule: true, Images: new Proxy({}, { get: () => ({ uri: 'asset.png' }) }) };
extra['@/assets'] = { __esModule: true, Images: new Proxy({}, { get: () => ({ uri: 'asset.png' }) }) };
// The dialog's buttons as plain hosts that show their variant.
extra['./AppButton'] = {
  __esModule: true,
  default: (p: any) => h('button', { onClick: p.onPress, 'data-variant': p.variant, 'data-testid': p.testID }, p.label),
};

let logouts = 0;
Object.assign(services, {
  useAuth: () => ({ profile: { schooluserrole: 4, studentfirstname: 'Ann', studentlastname: 'Lee' }, logout: () => (logouts += 1) }),
  useSyncContent: () => ({ downloadContentFromRpi: () => undefined }),
});
const navProps = { state: { routes: [{ name: 'home' }], index: 0 } };

const modal = (r: ReactTestRenderer) => r.root.findByType('modal' as any);
const isOpen = (r: ReactTestRenderer) => modal(r).props.visible === true;
const dialogButton = (r: ReactTestRenderer, label: string) => {
  const found = r.root.findAll(n => n.type === ('button' as any) && n.children[0] === label);
  assert.equal(found.length, 1, `one "${label}" button in the dialog`);
  return found[0];
};
/** The control that opens the dialog: whatever is named "drawer.logout" and can be pressed (before the dialog's own button is drawn). */
const trigger = (r: ReactTestRenderer) => {
  const found = r.root.findAll(n => n.props.accessibilityLabel === 'drawer.logout' && typeof n.props.onPress === 'function');
  assert.ok(found.length > 0, 'a logout control');
  return found[0];
};

const controls: Array<[string, () => ReactTestRenderer]> = [
  ['phone Profile header button (LogoutButton)', () => render(h(require('../LogoutButton').default))],
  ['tablet rail (NavRail)', () => render(h(require('../NavRail').default, navProps))],
  ['desktop sidebar (NavSidebar)', () => render(h(require('../NavSidebar').default, navProps))],
];

for (const [name, open] of controls) {
  check(`${name}: pressing logout opens the dialog and does not log out`, () => {
    state.isCorporate = true;
    logouts = 0;
    const r = open();
    assert.equal(isOpen(r), false, 'closed before the press');
    act(() => trigger(r).props.onPress());
    assert.equal(isOpen(r), true, 'open after the press');
    assert.equal(logouts, 0, 'nothing ended the session yet');
  });

  check(`${name}: Cancel keeps the session and closes the dialog`, () => {
    state.isCorporate = true;
    logouts = 0;
    const r = open();
    act(() => trigger(r).props.onPress());
    act(() => dialogButton(r, 'button.cancel').props.onClick());
    assert.equal(logouts, 0);
    assert.equal(isOpen(r), false);
  });

  check(`${name}: a tap outside the card keeps the session and closes the dialog`, () => {
    state.isCorporate = true;
    logouts = 0;
    const r = open();
    act(() => trigger(r).props.onPress());
    const scrim = r.root.findAll(n => n.props.testID === 'logout-scrim' && typeof n.props.onPress === 'function');
    assert.ok(scrim.length > 0, 'the veil can be pressed');
    act(() => scrim[0].props.onPress());
    assert.equal(logouts, 0);
    assert.equal(isOpen(r), false);
  });

  check(`${name}: Android Back keeps the session and closes the dialog`, () => {
    state.isCorporate = true;
    logouts = 0;
    const r = open();
    act(() => trigger(r).props.onPress());
    act(() => modal(r).props.onRequestClose());
    assert.equal(logouts, 0);
    assert.equal(isOpen(r), false);
  });

  check(`${name}: Log out in the dialog ends the session once`, () => {
    state.isCorporate = true;
    logouts = 0;
    const r = open();
    act(() => trigger(r).props.onPress());
    act(() => dialogButton(r, 'drawer.logout').props.onClick());
    assert.equal(logouts, 1);
    assert.equal(isOpen(r), false);
  });
}

check('the dialog: title is a heading, message shown, confirm is destructive, Cancel is not', () => {
  state.isCorporate = true;
  const r = render(h(require('../LogoutButton').default));
  act(() => trigger(r).props.onPress());
  const textHost = (text: string) => r.root.findAll(n => typeof n.type === 'string' && n.children.length === 1 && n.children[0] === text);
  const title = textHost('screen.profile.logoutConfirmTitle');
  assert.equal(title.length, 1);
  assert.equal(title[0].props.role, 'heading');
  assert.equal(textHost('screen.profile.logoutConfirmMessage').length, 1);
  assert.equal(dialogButton(r, 'drawer.logout').props['data-variant'], 'destructive');
  assert.notEqual(dialogButton(r, 'button.cancel').props['data-variant'], 'destructive');
});

done();
