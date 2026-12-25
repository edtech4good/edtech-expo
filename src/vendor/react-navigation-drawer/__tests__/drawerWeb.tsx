/**
 * The web drawer's overlay, the "close" button beside the menu:
 *  - it is drawn only while the menu is open, so a closed menu leaves no
 *    invisible button for the keyboard;
 *  - both drawer layouts name it in the interface language.
 *
 * Plain script run by `tsx` (package.json `test:kidsaccount`). Exits non-zero
 * on the first failure.
 */
import { assert, check, done, extra, h, render, services, state, THEME, Pass } from '../../../components/ui/__tests__/a11yHarness';

const value = (v: unknown) => ({ value: v });
extra['react-native-reanimated'] = {
  __esModule: true,
  default: { View: Pass },
  interpolate: () => 0,
  runOnJS: (f: unknown) => f,
  useAnimatedGestureHandler: () => () => undefined,
  useAnimatedStyle: () => ({}),
  useDerivedValue: (f: () => unknown) => value(f()),
  useSharedValue: value,
};
extra['@react-navigation/drawer/lib/module/utils/DrawerProgressContext'] = {
  __esModule: true,
  default: require('react').createContext(null),
};
extra['@react-navigation/drawer/lib/module/views/GestureHandler'] = {
  __esModule: true,
  GestureState: {},
  PanGestureHandler: Pass,
};
extra['@react-navigation/drawer/lib/module/views/modern/Overlay'] = {
  __esModule: true,
  default: (p: any) => h('overlay', p),
};

const Drawer = require('../DrawerWeb').default;
const overlays = (open: boolean, drawerType = 'front') =>
  render(
    h(Drawer, {
      open,
      drawerType,
      drawerPosition: 'right',
      dimensions: { width: 390, height: 800 },
      drawerStyle: { width: 320 },
      renderDrawerContent: () => null,
      renderSceneContent: () => null,
    }),
  ).root.findAllByType('overlay' as any).length;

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
