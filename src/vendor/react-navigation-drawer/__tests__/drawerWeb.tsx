/**
 * The web drawer, a right-hand menu over the page:
 *  - open, it sits against the right edge; closed, it is not displayed, and it
 *    is never shifted, so it adds no width to the page;
 *  - the "close" button beside it is drawn only while it is open, carries the
 *    name it was given and closes the menu;
 *  - both drawer layouts name that button in the interface language.
 *
 * Plain script run by `tsx` (package.json `test:kidsaccount`). Exits non-zero
 * on the first failure.
 */
import { assert, check, done, extra, h, render, RN, services, state, THEME, Pass } from '../../../components/ui/__tests__/a11yHarness';

const value = (v: unknown) => ({ value: v });
extra['react-native-reanimated'] = {
  __esModule: true,
  default: { View: (p: any) => h('animated', p, p.children) },
  interpolate: () => 0,
  runOnJS: (f: unknown) => f,
  useAnimatedGestureHandler: () => () => undefined,
  useAnimatedStyle: (f: () => unknown) => f(),
  useDerivedValue: (f: () => unknown) => value(f()),
  useSharedValue: value,
};
extra['@react-navigation/drawer/lib/module/utils/DrawerProgressContext'] = {
  __esModule: true,
  default: require('react').createContext(null),
};
extra['@react-navigation/drawer/lib/module/views/GestureHandler'] = {
  __esModule: true,
  // Two different values, or the drawer reads a swipe under way.
  GestureState: { UNDETERMINED: 0, ACTIVE: 4 },
  PanGestureHandler: Pass,
};
extra['@react-navigation/drawer/lib/module/views/modern/Overlay'] = {
  __esModule: true,
  default: (p: any) => h('overlay', p),
};

// The layouts ask it for the header's height; its index also loads pictures.
extra['@react-navigation/elements'] = { __esModule: true, getDefaultHeaderHeight: () => 64 };

const Drawer = require('../DrawerWeb').default;
const drawer = (props: Record<string, unknown>, width = 390) =>
  render(
    h(Drawer, {
      drawerType: 'front',
      drawerPosition: 'right',
      dimensions: { width, height: 800 },
      drawerStyle: { width: 320 },
      renderDrawerContent: () => h('menu'),
      renderSceneContent: () => null,
      ...props,
    }),
  ).root;
const overlays = (open: boolean, drawerType = 'front') =>
  drawer({ open, drawerType }).findAllByType('overlay' as any).length;
/** The resolved style of the box holding the menu. */
const menuStyle = (open: boolean, width: number, drawerType = 'front') => {
  const boxes = drawer({ open, drawerType }, width).findAll(n => n.type === ('animated' as any) && n.findAllByType('menu' as any).length === 1);
  return RN.StyleSheet.flatten(boxes[boxes.length - 1].props.style);
};

for (const width of [390, 1280]) {
  check(`loaded at ${width}: an open menu is at the right edge; a closed one is not displayed; neither is shifted`, () => {
    const open = menuStyle(true, width);
    assert.equal(open.right, 0);
    assert.deepEqual(open.transform, []);
    assert.notEqual(open.display, 'none');
    const closed = menuStyle(false, width);
    assert.equal(closed.display, 'none');
    assert.deepEqual(closed.transform, []);
  });
}

check('a permanent menu stays displayed although its status is closed', () => {
  // The side navigation of the wide layout: its status is never "open".
  const style = menuStyle(false, 1280, 'permanent');
  assert.notEqual(style.display, 'none');
});

check('the close button has the name it was given, and pressing it closes the menu', () => {
  let closes = 0;
  const overlay = drawer({ open: true, overlayAccessibilityLabel: 'បិទ', onClose: () => (closes += 1) }).findByType('overlay' as any);
  assert.equal(overlay.props.accessibilityLabel, 'បិទ');
  assert.equal(closes, 0);
  overlay.props.onPress();
  assert.equal(closes, 1);
});

check('the overlay is drawn only while the menu is open', () => {
  assert.equal(overlays(false), 0);
  assert.equal(overlays(true), 1);
  // A permanent menu has none.
  assert.equal(overlays(true, 'permanent'), 0);
});

// The layouts, with the navigator replaced by one that keeps its options.
let options: any;
const Navigator = (p: any) => {
  options = p.screenOptions;
  return null;
};
Navigator.Screen = () => null;
extra['expo-router/drawer'] = { __esModule: true, Drawer: Navigator };
extra['expo-router'] = { __esModule: true, Tabs: Pass, router: {}, usePathname: () => '/home' };
extra['@expo/vector-icons'] = { __esModule: true, MaterialIcons: () => null };
extra['@/components'] = { __esModule: true, CustomDrawer: () => null, DrawerButton: () => null };
extra['@/screens/MyProgress/awards/AwardEarnedSheet'] = { __esModule: true, default: () => null };
extra['@/components/ui/OfflineAnnouncerRegion'] = { __esModule: true, default: () => null };
// The teacher's layout asks who is signed in; with nobody it draws its navigator.
extra['@/redux/slices'] = { ...(extra['@/redux/slices'] as object), getProfile: () => undefined };
services.useNavShell = () => ({ isRail: false, isSidebar: false, isTabs: false, hasPermanentNav: false });
Object.assign(THEME, { fontSizes: { ...THEME.fontSizes, h4: 20 } });
state.isCorporate = false;

for (const [name, path] of [
  ['learner', '../../../../app/(app)/(home)/_layout'],
  ['teacher', '../../../../app/(app)/teacher/_layout'],
]) {
  check(`${name} layout: the close button is named with the interface's "close"`, () => {
    options = undefined;
    const Layout = require(path).default;
    render(h(Layout));
    assert.equal(options.overlayAccessibilityLabel, 'button.close');
  });
}

done();
