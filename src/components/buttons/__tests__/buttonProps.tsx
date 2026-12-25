/**
 * The kids buttons pass their accessibility props, test id and hit slop on to
 * the thing that is pressed (FilledButton, OutlineButton, IconButton), and the
 * drawer button has a name and says whether the drawer is open.
 *
 * Plain script run by `tsx` (package.json `test:kidsfoundations`).
 */
import { check, done, h, render, assert, extra, THEME } from '../../ui/__tests__/a11yHarness';
import type { ReactTestRenderer } from '../../ui/__tests__/a11yHarness';
import React from 'react';

Object.assign(THEME, { fontSizes: { ...THEME.fontSizes, h3: 32, sh3: 14 } });
const DrawerStatusContext = React.createContext<string | undefined>(undefined);
extra['@react-navigation/drawer'] = { __esModule: true, DrawerStatusContext };
extra['@react-navigation/native'] = { __esModule: true, DrawerActions: { toggleDrawer: () => ({}) } };
extra['@expo/vector-icons'] = { __esModule: true, MaterialCommunityIcons: () => null };
extra['../../utils'] = { __esModule: true, changeColorOpacity: (c: string) => c, isDisabled: () => 100 };
extra['../texts/ButtonText'] = { __esModule: true, default: (p: any) => h('span', null, p.children) };
extra['../texts/SH3'] = { __esModule: true, default: () => null };

extra['@/redux/slices'] = { __esModule: true, getProfile: () => ({ schooluserrole: 4 }) };

const FilledButton = require('../FilledButton').default;
const OutlineButton = require('../OutlineButton').default;
const IconButton = require('../IconButton').default;
const DrawerButton = require('../DrawerButton').default;

/** The deepest composite that takes the press: what the platform is given. */
const pressed = (r: ReactTestRenderer) =>
  r.root.findAll(n => typeof n.type !== 'string' && 'onPress' in n.props).slice(-1)[0].props;

const PROPS = {
  accessibilityRole: 'link',
  accessibilityLabel: 'Start lesson',
  accessibilityHint: 'Opens the video',
  accessibilityState: { selected: true },
  testID: 'start',
  hitSlop: { top: 6, bottom: 6, left: 6, right: 6 },
};

for (const [name, Button] of [['FilledButton', FilledButton], ['OutlineButton', OutlineButton], ['IconButton', IconButton]] as const) {
  check(`${name}: role, label, hint, state, test id and hit slop reach the pressed element`, () => {
    const p = pressed(render(h(Button, PROPS, 'Go')));
    assert.equal(p.accessibilityRole, 'link');
    assert.equal(p.accessibilityLabel, 'Start lesson');
    assert.equal(p.accessibilityHint, 'Opens the video');
    assert.deepEqual(p.accessibilityState, { selected: true, disabled: false });
    assert.equal(p.testID, 'start');
    assert.deepEqual(p.hitSlop, PROPS.hitSlop);
  });
  check(`${name}: a button by default, and disabled is part of its state`, () => {
    const p = pressed(render(h(Button, { disabled: true }, 'Go')));
    assert.equal(p.accessibilityRole, 'button');
    assert.equal(p.accessibilityState.disabled, true);
  });
}

for (const [name, Button] of [['FilledButton', FilledButton], ['OutlineButton', OutlineButton]] as const) {
  check(`${name}: loading is told as busy`, () => {
    assert.equal(pressed(render(h(Button, { isLoading: true }, 'Go'))).accessibilityState.busy, true);
    assert.equal('busy' in pressed(render(h(Button, {}, 'Go'))).accessibilityState, false);
  });
}
check('FilledButton: keeps its name while the spinner replaces the label', () => {
  const p = pressed(render(h(FilledButton, { isLoading: true }, 'Go')));
  assert.equal(p.accessibilityLabel, 'Go');
  assert.equal(p.accessibilityState.disabled, true);
});

check('DrawerButton: named after what the drawer holds, with a 48dp target', () => {
  const p = pressed(render(h(DrawerButton)));
  assert.equal(p.accessibilityLabel, 'drawer.home, screen.myProgress.title, drawer.profile');
  assert.equal(p.accessibilityRole, 'button');
  assert.deepEqual(p.hitSlop, { top: 8, bottom: 8, left: 8, right: 8 });
});
check('DrawerButton: says whether the drawer is open, and nothing outside a drawer', () => {
  const inside = (status: string) =>
    pressed(render(h(DrawerStatusContext.Provider, { value: status }, h(DrawerButton)))).accessibilityState;
  assert.equal(inside('open').expanded, true);
  assert.equal(inside('closed').expanded, false);
  assert.equal('expanded' in pressed(render(h(DrawerButton))).accessibilityState, false);
});
check('DrawerButton: the web is told whether the menu is open, and the button can be found', () => {
  const told = (element: React.ReactElement) =>
    render(element).root.findAll(n => typeof n.type === 'string' && n.props['aria-expanded'] !== undefined).map(n => n.props['aria-expanded']);
  const inside = (status: string) => h(DrawerStatusContext.Provider, { value: status }, h(DrawerButton));
  assert.deepEqual(told(inside('open')), [true]);
  assert.deepEqual(told(inside('closed')), [false]);
  assert.deepEqual(told(h(DrawerButton)), []);
  assert.equal(pressed(render(h(DrawerButton))).testID, 'menu-button');
});

done();
