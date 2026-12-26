/**
 * The frame of the teacher's pages:
 *  - the teacher's menu in each design and shell: its names in order, what each
 *    entry opens, and the one entry marked at each address;
 *  - the learner's menus and layout options, which the teacher's share code with;
 *  - who may be at a teacher address, and where old addresses and sign-in go;
 *  - Back from a detail page, over the navigator's real history;
 *  - a teacher's profile page;
 *  - the whole options of the navigation shell, in both designs and languages;
 *  - room for the lowest Khmer signs in one-line texts.
 *
 * Plain script run by `tsx`. Exits non-zero on the first failure.
 */
import {
  act, assert, check, done, extra, h, render, RN, services, state, THEME, Pass, Box,
} from '../../../components/ui/__tests__/a11yHarness';
import type { ReactTestInstance, ReactTestRenderer } from '../../../components/ui/__tests__/a11yHarness';
import { TabRouter, CommonActions } from '@react-navigation/routers';

let path = '/teacher';
let profile: Record<string, unknown> | undefined;
/** Where the router was told to go. */
let went: string[] = [];
/** What the navigators and their screens were given. */
let navigators: Array<{ kind: string; props: any }> = [];
let screens: Array<{ kind: string; name: string; options: any }> = [];
let backListeners: Array<() => boolean> = [];
let navigation: any;

const Module = require('node:module');
const load = Module._load;
Module._load = function (request: string, ...rest: unknown[]) {
  const loaded = load.call(this, request, ...rest);
  if (request === 'react-native')
    return new Proxy(loaded, {
      get: (target, k) =>
        k === 'PixelRatio'
          ? { get: () => state.density ?? 1, getFontScale: () => state.fontScale ?? 1 }
          : k === 'BackHandler'
          ? {
              addEventListener: (_name: string, fn: () => boolean) => {
                backListeners.push(fn);
                return { remove: () => (backListeners = backListeners.filter(x => x !== fn)) };
              },
            }
          : target[k],
    });
  return loaded;
};

const text = (p: any) => h('span', null, p.children);
const button = (p: any) => h('button', { onClick: p.onPress }, p.children ?? p.label);
const images = (from: string) => ({
  __esModule: true,
  Images: new Proxy({}, { get: (_t, name) => ({ uri: `${from}/${String(name)}` }) }),
});
const nav = (kind: string) => {
  const N: any = ({ children, ...props }: any) => {
    navigators.push({ kind, props });
    return h('navigator', null, children);
  };
  N.Screen = (p: any) => {
    screens.push({ kind, name: p.name, options: p.options });
    return null;
  };
  return N;
};
const Redirect = (p: any) => h('redirect', { href: p.href });
extra['expo-router'] = {
  __esModule: true,
  Tabs: nav('tabs'),
  Redirect,
  usePathname: () => path,
  router: { navigate: (to: string) => went.push(to), replace: (to: string) => went.push(to) },
  useNavigation: () => navigation ?? { setOptions: () => undefined },
  useFocusEffect: (effect: () => void | (() => void)) => require('react').useEffect(effect, [effect]),
};
// The real height rule; the package's index also loads pictures.
extra['@react-navigation/elements'] = {
  __esModule: true,
  getDefaultHeaderHeight: (...a: [any, boolean, number]) =>
    require('@react-navigation/elements/src/Header/getDefaultHeaderHeight').default(...a),
};
extra['react-native-safe-area-context'] = {
  __esModule: true,
  useSafeAreaInsets: () => state.insets ?? { top: 0, bottom: 0, left: 0, right: 0 },
};
extra['expo-router/drawer'] = { __esModule: true, Drawer: nav('drawer') };
extra['@/assets_edtech'] = images('assets_edtech');
extra['@/assets'] = images('assets');
extra['@expo/vector-icons'] = { __esModule: true, MaterialIcons: (p: any) => h('icon', p), MaterialCommunityIcons: () => null };
extra['@react-navigation/drawer'] = {
  __esModule: true,
  DrawerContentScrollView: Pass,
  useDrawerStatus: () => 'open',
  DrawerStatusContext: require('react').createContext(undefined),
};
for (const name of ['./texts/H4', './texts/H5', './texts/H6', './texts/SH3'])
  extra[name] = { __esModule: true, default: text };
extra['@/redux/slices'] = { ...(extra['@/redux/slices'] as object), getProfile: () => profile, getResourcePath: () => 'resources' };
extra['@/screens/MyProgress/awards/AwardEarnedSheet'] = { __esModule: true, default: () => null };
extra['@/components/ui/OfflineAnnouncerRegion'] = { __esModule: true, default: () => h('announcer') };
const named = (name: string) => {
  const c = () => null;
  Object.defineProperty(c, 'name', { value: name });
  return c;
};
extra['@/components'] = {
  __esModule: true,
  get StudentProfileCard() {
    return require('../../../components/StudentProfileCard').default;
  },
  get EyebrowText() {
    return require('../../../components/ui/EyebrowText').default;
  },
  Chip: (p: any) => h('span', null, p.label),
  LayoutScrollView: Pass,
  DefaultBackgroundImage: () => null,
  Container: Pass,
  SizedBox: Box,
  OfflineBannerFrame: (p: any) => h('frame', null, p.children),
  BackButton: (p: any) => h('button', { onClick: p.onPress }, 'back'),
  CustomDrawer: named('CustomDrawer'),
  NavRail: named('NavRail'),
  NavSidebar: named('NavSidebar'),
  DrawerButton: named('DrawerButton'),
  LogoutButton: named('LogoutButton'),
  NAV_RAIL_WIDTH: 88,
  NAV_SIDEBAR_WIDTH: 248,
};
let shell: 'tabs' | 'rail' | 'sidebar' | 'drawer' = 'tabs';
Object.assign(services, {
  useTypeRole: () => ({ fontFamily: 'font-role', fontSize: 16, lineHeight: 26 }),
  useAuth: () => ({ profile, logout: () => undefined }),
  useFont: (weight?: string) => `font-${weight ?? 'normal'}`,
  useNavShell: () => ({
    shell,
    isTabs: shell === 'tabs',
    isRail: shell === 'rail',
    isSidebar: shell === 'sidebar',
    isDrawer: shell === 'drawer',
    hasPermanentNav: shell === 'rail' || shell === 'sidebar',
  }),
});
Object.assign(THEME, {
  fontSizes: { ...THEME.fontSizes, h4: 20, subtitle: 18 },
  breakpoints: { DEFAULT_MIN_WIDTH: 768 },
  layouts: { ...THEME.layouts, divider: 1, defaultRadius: 8, defaultComponentSize: 64, xlarge: 24 },
});

const LEARNER = { schooluserrole: 4, studentfirstname: 'Dara', studentlastname: 'Sok', schoolusername: 'dara.sok', dateofbirth: '', dateofjoin: '2 Jan 2026', contact: '012', schoolname: 'Sunflower School' };
const TEACHER = { ...LEARNER, schooluserrole: 2, schoolusername: 'teacher.one' };

/** One entry per button that says whether it is selected (wrappers repeat props). */
const entries = (r: ReactTestRenderer) => {
  const seen = new Map<string, ReactTestInstance>();
  r.root
    .findAll(n => typeof n.type !== 'string' && n.props.accessibilityRole === 'button' && typeof n.props.accessibilityLabel === 'string' && typeof n.props.onPress === 'function')
    .forEach(n => seen.has(n.props.accessibilityLabel) || seen.set(n.props.accessibilityLabel, n));
  return [...seen.values()];
};
const labels = (r: ReactTestRenderer) => entries(r).map(n => n.props.accessibilityLabel);
const selected = (r: ReactTestRenderer) =>
  entries(r).filter(n => n.props.accessibilityState?.selected).map(n => n.props.accessibilityLabel);
/** The entries a web screen reader is told are the current page. */
const current = (r: ReactTestRenderer) =>
  entries(r).filter(n => r.root.findAll(m => m.props.accessibilityLabel === n.props.accessibilityLabel && m.props['aria-current'] === 'page').length > 0).map(n => n.props.accessibilityLabel);
const press = (r: ReactTestRenderer, label: string) =>
  act(() => entries(r).find(n => n.props.accessibilityLabel === label)!.props.onPress());

const drawerMenu = () =>
  render(h(require('../../../components/CustomDrawer').default, { state: { index: 0, routes: [{ name: 'index' }] } }));
const rail = (route: string) =>
  render(h(require('../../../components/ui/NavRail').default, { state: { index: 0, routes: [{ name: route }] } }));
const sidebar = (route: string) =>
  render(h(require('../../../components/ui/NavSidebar').default, { state: { index: 0, routes: [{ name: route }] } }));

// ----------------------------------------------------------- the teacher's menu
const namesFor = (corporate: boolean) => [
  corporate ? 'teacher.nav.cohort' : 'teacher.nav.class',
  'teacher.nav.learners',
  'teacher.nav.scores',
  'drawer.profile',
];
const TARGETS = ['/teacher', '/teacher/learners', '/teacher/scores', '/teacher/profile'];
/** Address, the navigator's route there, and which of the four entries is marked. */
const ADDRESSES: Array<[address: string, route: string, marked: number]> = [
  ['/teacher', 'index', 0],
  ['/teacher/learners', 'learners/index', 1],
  ['/teacher/learners/abc', 'learners/[studentid]', 1],
  ['/teacher/scores', 'scores/index', 2],
  ['/teacher/scores/abc', 'scores/[lessonid]', 2],
  ['/teacher/scores/module/abc', 'scores/module/[levelid]', 2],
  ['/teacher/profile', 'profile', 3],
];

for (const corporate of [false, true]) {
  const design = corporate ? 'corporate' : 'kids';
  check(`${design}: the menu drawer lists the four pages, opens each, and marks exactly one`, () => {
    state.isCorporate = corporate;
    profile = TEACHER;
    const names = namesFor(corporate);
    for (const [address, , marked] of ADDRESSES) {
      path = address;
      const r = drawerMenu();
      assert.deepEqual(labels(r), [...names, 'drawer.logout']);
      assert.deepEqual(selected(r), [names[marked]], address);
    }
    const r = drawerMenu();
    went = [];
    names.forEach(name => press(r, name));
    assert.deepEqual(went, TARGETS);
  });
}

check('the rail lists the four pages, opens each, and marks exactly one; its picture opens the teacher profile', () => {
  state.isCorporate = true;
  profile = TEACHER;
  const names = namesFor(true);
  for (const [address, route, marked] of ADDRESSES) {
    const r = rail(route);
    assert.deepEqual(labels(r).slice(0, 4), names);
    assert.deepEqual(selected(r), [names[marked]], address);
    assert.deepEqual(current(r), [names[marked]], address);
  }
  const r = rail('index');
  went = [];
  names.forEach(name => press(r, name));
  assert.deepEqual(went, TARGETS);
  // The picture button is also named "Profile"; it stands apart from the entries.
  const picture = r.root.findAll(n => n.props.accessibilityLabel === 'drawer.profile' && n.props.style?.marginTop !== undefined && typeof n.props.onPress === 'function')[0];
  went = [];
  act(() => picture.props.onPress());
  assert.deepEqual(went, ['/teacher/profile']);
});

check('the side menu lists three pages with Profile in the block at its bottom', () => {
  state.isCorporate = true;
  profile = TEACHER;
  const names = namesFor(true).slice(0, 3);
  const block = 'Dara Sok, drawer.profileAndSettings';
  for (const [address, route, marked] of ADDRESSES) {
    const r = sidebar(route);
    assert.deepEqual(labels(r), [...names, 'drawer.logout', block]);
    // As for a learner, the block itself is never marked.
    assert.deepEqual(selected(r), marked < 3 ? [names[marked]] : [], address);
    assert.deepEqual(current(r), marked < 3 ? [names[marked]] : [], address);
  }
  const r = sidebar('index');
  went = [];
  [...names, block].forEach(name => press(r, name));
  assert.deepEqual(went, TARGETS);
});

check("the rail's profile button shows the initials the side menu shows, unspoken, for a learner and a teacher", () => {
  state.isCorporate = true;
  const texts = (n: ReactTestInstance) => n.findAll(m => typeof m.type === 'string' && typeof m.props.children === 'string').map(m => m.props.children as string).filter(Boolean);
  const button = (r: ReactTestRenderer) =>
    r.root.findAll(n => n.props.accessibilityLabel === 'drawer.profile' && n.props.style?.marginTop !== undefined && typeof n.props.onPress === 'function')[0];
  for (const [who, initials] of [
    [TEACHER, 'DS'],
    [LEARNER, 'DS'],
    [{ ...TEACHER, studentfirstname: '', studentlastname: '' }, 't'],
    [{ ...TEACHER, studentfirstname: '', studentlastname: '', schoolusername: '' }, ''],
  ] as const) {
    profile = who;
    const inRail = button(rail('index'));
    assert.deepEqual(texts(inRail), initials ? [initials] : [], JSON.stringify(who));
    assert.ok(inRail.findAll(n => n.props['aria-hidden'] === true).length > 0, 'hidden from screen readers');
    assert.equal(inRail.findAll(n => n.props.source !== undefined).length, 0, 'no picture');
    assert.deepEqual(texts(sidebar('index').root).filter(t => t === initials), initials ? [initials] : [], 'side menu');
  }
});

check('the initials circle: 40 across, round, the initials in white on blue', () => {
  const InitialsCircle = require('../../../components/ui/InitialsCircle').default;
  const r = render(h(InitialsCircle, { name: 'Dara Sok' }));
  const styleOf = (type: unknown) => Object.assign({}, ...[r.root.findByType(type as any).props.style].flat());
  const circle = styleOf(RN.View);
  const text = styleOf(RN.Text);
  assert.deepEqual([circle.width, circle.height, circle.borderRadius], [40, 40, (THEME as any).radii.pill]);
  assert.equal(circle.backgroundColor, THEME.colors.primary);
  assert.deepEqual([text.fontSize, text.color], [16, THEME.colors.onPrimary]);
  assert.notEqual(THEME.colors.onPrimary, THEME.colors.primary);
});

check('the menu button is named after the four pages', () => {
  extra['./IconButton'] = { __esModule: true, default: (p: any) => h('button', { 'aria-label': p.accessibilityLabel }) };
  extra['@react-navigation/native'] = { __esModule: true, DrawerActions: {} };
  state.isCorporate = false;
  profile = TEACHER;
  const r = render(h(require('../../../components/buttons/DrawerButton').default));
  assert.equal(r.root.findByType('button' as any).props['aria-label'], namesFor(false).join(', '));
});

// -------------------------------------------------------------- the learner's
check("the learner's menu, rail and side menu are what they were", () => {
  profile = LEARNER;
  for (const corporate of [false, true]) {
    state.isCorporate = corporate;
    path = '/progress';
    const r = drawerMenu();
    assert.deepEqual(labels(r), ['drawer.home', 'screen.myProgress.title', 'drawer.profile', 'drawer.logout']);
    assert.deepEqual(selected(r), ['screen.myProgress.title']);
    went = [];
    labels(r).slice(0, 3).forEach(name => press(r, name));
    assert.deepEqual(went, ['/home/subjects', '/progress', '/profile']);
  }
  const railMenu = rail('progress/award');
  assert.deepEqual(labels(railMenu), ['drawer.home', 'drawer.library', 'screen.myProgress.title', 'drawer.profile', 'drawer.logout']);
  assert.deepEqual(selected(railMenu), ['screen.myProgress.title']);
  went = [];
  labels(railMenu).slice(0, 4).forEach(name => press(railMenu, name));
  assert.deepEqual(went, ['/home/subjects', '/library', '/progress', '/profile']);
  const side = sidebar('library/index');
  assert.deepEqual(labels(side), ['drawer.home', 'drawer.library', 'screen.myProgress.title', 'drawer.logout', 'Dara Sok, drawer.profileAndSettings']);
  assert.deepEqual(selected(side), ['drawer.library']);
  went = [];
  press(side, 'Dara Sok, drawer.profileAndSettings');
  assert.deepEqual(went, ['/profile']);
});

/** Renders a layout in one shell and returns what its navigator was given. */
function layout(file: string, as: typeof shell) {
  shell = as;
  navigators = [];
  screens = [];
  const r = render(h(require(file).default));
  return { r, navigator: navigators[navigators.length - 1], screens };
}
const LEARNER_LAYOUT = '../../../../app/(app)/(home)/_layout';
const TEACHER_LAYOUT = '../../../../app/(app)/teacher/_layout';
const headers = (l: ReturnType<typeof layout>) =>
  l.screens.map(s => [s.name, s.options?.headerShown, s.options?.href]);

check("a held Enter is watched over while a teacher's pages are open, not a learner's", () => {
  const listeners = new Set<unknown>();
  const held = (globalThis as any).document;
  (globalThis as any).document = {
    addEventListener: (type: string, fn: unknown) => type === 'keydown' && listeners.add(fn),
    removeEventListener: (_type: string, fn: unknown) => listeners.delete(fn),
  };
  try {
    state.isCorporate = true;
    state.language = 'en';
    for (const [who, at, file, expected] of [
      [LEARNER, '/home', LEARNER_LAYOUT, 0],
      [TEACHER, '/teacher', TEACHER_LAYOUT, 1],
    ] as const) {
      profile = who;
      path = at;
      for (const as of ['tabs', 'sidebar'] as const) {
        const { r } = layout(file, as);
        assert.equal(listeners.size, expected, `${file} ${as}`);
        act(() => r.unmount());
        assert.equal(listeners.size, 0);
      }
    }
  } finally {
    (globalThis as any).document = held;
  }
});

check("the learner's layout options are what they were", () => {
  profile = LEARNER;
  state.isCorporate = true;
  state.language = 'en';
  path = '/home';
  const tabs = layout(LEARNER_LAYOUT, 'tabs');
  const bar = tabs.navigator.props.screenOptions;
  assert.deepEqual(tabs.navigator.props.backBehavior, undefined);
  assert.deepEqual(bar.tabBarStyle, { backgroundColor: THEME.colors.surface, borderTopWidth: 1, borderTopColor: THEME.colors.divider });
  assert.deepEqual(bar.tabBarLabelStyle, { fontFamily: 'font-semi', fontSize: 10 });
  assert.equal(bar.headerShown, false);
  assert.deepEqual(headers(tabs), [
    ['home', undefined, undefined],
    ['library/index', undefined, undefined],
    ['progress/index', true, undefined],
    ['progress/award', true, null],
    ['progress/certificate', true, null],
    ['profile/index', true, undefined],
  ]);
  assert.equal(tabs.screens[2].options.headerTitleAlign, 'center');
  state.language = 'km';
  const khmer = layout(LEARNER_LAYOUT, 'tabs').navigator.props.screenOptions;
  assert.deepEqual([khmer.tabBarStyle.height, khmer.tabBarStyle.paddingTop, khmer.tabBarStyle.paddingBottom, khmer.tabBarLabelStyle.fontSize, khmer.tabBarLabelStyle.lineHeight], [64, 8, 6, 13, 18]);
  state.language = 'en';
  for (const [as, width, content] of [['rail', 88, 'NavRail'], ['sidebar', 248, 'NavSidebar'], ['drawer', undefined, 'CustomDrawer']] as const) {
    const l = layout(LEARNER_LAYOUT, as);
    const o = l.navigator.props.screenOptions;
    assert.equal(l.navigator.props.drawerContent({}).type.name, content);
    assert.deepEqual([o.headerTitleAlign, o.drawerPosition, o.drawerType, o.drawerStyle?.width], ['center', width ? 'left' : 'right', width ? 'permanent' : undefined, width]);
    assert.equal(l.navigator.props.initialRouteName, 'profile/index');
    assert.equal(l.navigator.props.backBehavior, undefined);
    assert.deepEqual(headers(l).map(x => x.slice(0, 2)), [
      ['home', false],
      ['library/index', !width],
      ['progress/index', !width],
      ['progress/award', true],
      ['progress/certificate', true],
      ['profile/index', undefined],
    ]);
  }
});

// ------------------------------------------------------- the teacher's layout
const redirect = (r: ReactTestRenderer) => r.root.findAll(n => n.type === ('redirect' as any)).map(n => n.props.href);

check('a learner at a teacher address goes to /home; a teacher and a missing profile do not', () => {
  for (const as of ['tabs', 'drawer'] as const) {
    profile = LEARNER;
    const l = layout(TEACHER_LAYOUT, as);
    assert.deepEqual(redirect(l.r), ['/home']);
    assert.equal(l.navigator, undefined, 'no navigator for a learner');
    for (const who of [TEACHER, undefined]) {
      profile = who;
      const ok = layout(TEACHER_LAYOUT, as);
      assert.deepEqual(redirect(ok.r), []);
      assert.ok(ok.navigator, 'the navigator is there');
      assert.equal(ok.r.root.findAll(n => n.type === ('announcer' as any)).length, 1);
    }
  }
});

check('corporate phone: four tabs in order, the detail pages without one, a header on every page', () => {
  profile = TEACHER;
  state.isCorporate = true;
  path = '/teacher';
  const l = layout(TEACHER_LAYOUT, 'tabs');
  assert.equal(l.navigator.kind, 'tabs');
  assert.equal(l.navigator.props.backBehavior, 'history');
  const tabs = l.screens.filter(s => s.options.href !== null);
  assert.deepEqual(
    tabs.map(s => [s.name, s.options.title, s.options.tabBarAccessibilityLabel, s.options.tabBarTestID, s.options.tabBarIcon({ color: 'c', size: 1 }).props.name]),
    [
      ['index', 'teacher.nav.cohort', 'teacher.nav.cohort', 'tab-teacher-class', 'home'],
      ['learners/index', 'teacher.nav.learners', 'teacher.nav.learners', 'tab-teacher-learners', 'people'],
      ['scores/index', 'teacher.nav.scores', 'teacher.nav.scores', 'tab-teacher-scores', 'insert-chart-outlined'],
      ['profile', 'drawer.profile', 'drawer.profile', 'tab-teacher-profile', 'account-circle'],
    ],
  );
  for (const s of tabs) assert.deepEqual([s.options.headerShown, s.options.headerTitleAlign], [true, 'center'], s.name);
  assert.equal(tabs[3].options.headerRight().type.name, 'LogoutButton');
  assert.deepEqual(
    l.screens.filter(s => s.options.href === null).map(s => [s.name, s.options.title, s.options.headerShown, s.options.headerLeft?.().props.parent]),
    [
      ['learners/[studentid]', 'teacher.nav.learners', true, '/teacher/learners'],
      ['scores/[lessonid]', 'teacher.nav.scores', true, '/teacher/scores'],
      ['scores/module/[levelid]', 'screen.level.moduleQuiz.chip', true, '/teacher/scores'],
      ['preview', undefined, false, undefined],
      ['[...old]', undefined, undefined, undefined],
    ],
  );
});

/** What each tab item draws with: its icon, given an unlit colour, and its label style. */
const tabLooks = (file: string, address: string) => {
  path = address;
  const { navigator, screens } = layout(file, 'tabs');
  return {
    bar: navigator.props.screenOptions.tabBarLabelStyle,
    tabs: screens
      .filter(s => s.options.href !== null)
      .map(s => {
        const { name, size, color } = s.options.tabBarIcon({ color: 'unlit', size: 7 }).props;
        const label = Object.assign({}, ...[s.options.tabBarLabelStyle ?? navigator.props.screenOptions.tabBarLabelStyle].flat());
        return { tab: s.name as string, icon: { name, size, color }, label };
      }),
  };
};
/**
 * The names of the tabs lit at `address`. A lit tab differs from the same tab
 * unlit in the blue of its icon and label, and in nothing else.
 */
const litTabs = (file: string, address: string) => {
  const unlit = tabLooks(file, file === TEACHER_LAYOUT ? '/teacher' : '/home');
  for (const t of unlit.tabs) assert.deepEqual([t.icon.color, t.label], ['unlit', unlit.bar], `${t.tab} unlit`);
  const now = tabLooks(file, address);
  return now.tabs
    .map((t, i) => {
      const plain = unlit.tabs[i];
      const lit = t.icon.color === THEME.colors.primary;
      const expected = lit
        ? { tab: plain.tab, icon: { ...plain.icon, color: THEME.colors.primary }, label: { ...plain.label, color: THEME.colors.primary } }
        : plain;
      assert.deepEqual(t, expected, `${t.tab} at ${address}`);
      return lit ? t.tab : '';
    })
    .filter(Boolean);
};

check('corporate phone: the tab a detail page belongs to stays lit', () => {
  profile = TEACHER;
  state.isCorporate = true;
  const lit = (address: string) => litTabs(TEACHER_LAYOUT, address);
  for (const [address, route] of ADDRESSES) {
    const expected = route.startsWith('learners/[') ? ['learners/index'] : route.startsWith('scores/') && route !== 'scores/index' ? ['scores/index'] : [];
    assert.deepEqual(lit(address), expected, address);
  }
});

check('the pages seen as a learner does start anew each time, and Scores is lit while they are open', () => {
  profile = TEACHER;
  for (const as of ['tabs', 'drawer'] as const) {
    state.isCorporate = as === 'tabs';
    path = '/teacher';
    const options = layout(TEACHER_LAYOUT, as).screens.find(s => s.name === 'preview')!.options;
    assert.deepEqual([options.unmountOnBlur, options.headerShown], [true, false], as);
  }
  state.isCorporate = true;
  for (const address of ['/teacher/preview', '/teacher/preview/quiz', '/teacher/preview/result'])
    assert.deepEqual(litTabs(TEACHER_LAYOUT, address), ['scores/index'], address);
});

check("corporate phone: a learner's My progress stays lit on an award's and a certificate's page", () => {
  profile = LEARNER;
  state.isCorporate = true;
  for (const address of ['/progress/award', '/progress/certificate']) assert.deepEqual(litTabs(LEARNER_LAYOUT, address), ['progress/index'], address);
  for (const address of ['/progress', '/profile', '/home/subjects', '/library']) assert.deepEqual(litTabs(LEARNER_LAYOUT, address), [], address);
});

check("corporate phone: an unlit tab's icon takes the bar's colour; every teacher header has the header look", () => {
  profile = TEACHER;
  path = '/teacher';
  const before = { ...THEME };
  // Both designs' colours: some that are alike in one differ in the other.
  for (const design of ['corporate', 'kids'] as const) {
    Object.assign(THEME, require(`../../../themes/tokens/${design}`).default);
    state.isCorporate = design === 'corporate';
    const look = [THEME.colors.customAppBar, 'font-semi', (THEME.fontSizes as any).h4, THEME.colors.customHeaderTitle];
    const headerLook = (o: any) => [o.headerStyle?.backgroundColor, o.headerTitleStyle?.fontFamily, o.headerTitleStyle?.fontSize, o.headerTitleStyle?.color];
    const tabs = layout(TEACHER_LAYOUT, 'tabs');
    const icons = tabs.screens.filter(s => s.options.tabBarIcon).map(s => {
      const icon = s.options.tabBarIcon({ color: 'from-bar', size: 7 }).props;
      return [s.name, icon.name, icon.size, icon.color];
    });
    assert.deepEqual(icons, [
      ['index', 'home', 7, 'from-bar'],
      ['learners/index', 'people', 7, 'from-bar'],
      ['scores/index', 'insert-chart-outlined', 7, 'from-bar'],
      ['profile', 'account-circle', 7, 'from-bar'],
    ]);
    for (const s of tabs.screens.filter(s => s.options.headerShown)) assert.deepEqual(headerLook(s.options), look, s.name);
    for (const as of ['rail', 'sidebar'] as const) {
      const l = layout(TEACHER_LAYOUT, as);
      for (const s of l.screens.filter(s => s.options.headerShown !== false)) {
        const o = { ...l.navigator.props.screenOptions, ...s.options };
        assert.deepEqual(headerLook(o), look, `${design} ${as} ${s.name}`);
      }
    }
  }
  Object.assign(THEME, before);
});

// ------------------------------------------------------ the shell's options
/** What useNavShellOptions() gives, less the two functions drawn elsewhere. */
function shellOptions(as: typeof shell) {
  shell = as;
  let got: any;
  const Probe = () => {
    got = require('../../../components/ui/navShellOptions').useNavShellOptions();
    return null;
  };
  render(h(Probe));
  const { headerLeft, ...drawerScreenOptions } = got.drawerScreenOptions;
  assert.equal(headerLeft(), null);
  return { tabs: got.tabScreenOptions, phone: got.phoneHeaderOptions, drawer: drawerScreenOptions, appBar: got.appBarStyle };
}

check("the shell's whole options, in both designs and both languages", () => {
  const before = { ...THEME };
  for (const design of ['corporate', 'kids'] as const) {
    Object.assign(THEME, require(`../../../themes/tokens/${design}`).default);
    const sizes = THEME.fontSizes as any;
    for (const language of ['en', 'km']) {
      state.language = language;
      state.isCorporate = design === 'corporate';
      const km = language === 'km';
      const room = km ? Math.ceil(0.96 * sizes.h4 - (1.36 * sizes.h4) / 2) : 0;
      const title = {
        fontFamily: 'font-semi',
        fontSize: sizes.h4,
        color: THEME.colors.customHeaderTitle,
        ...(km ? { paddingBottom: room, marginBottom: -room } : {}),
      };
      const bar = {
        headerShown: false,
        tabBarActiveTintColor: THEME.colors.primary,
        tabBarInactiveTintColor: THEME.colors.onSurfaceVariant,
        tabBarStyle: {
          backgroundColor: THEME.colors.surface,
          borderTopWidth: 1,
          borderTopColor: THEME.colors.divider,
          ...(km ? { height: 64, paddingTop: 8, paddingBottom: 6 } : {}),
        },
        tabBarLabelStyle: km
          ? { fontFamily: 'font-semi', fontSize: 13, lineHeight: 18, paddingBottom: 4, marginBottom: -4 }
          : { fontFamily: 'font-semi', fontSize: 10 },
      };
      const phone = {
        headerShown: true,
        headerTitleAlign: 'center',
        headerTitleStyle: title,
        headerShadowVisible: false,
        headerStyle: { backgroundColor: THEME.colors.customAppBar },
      };
      const drawer = {
        headerTitleAlign: 'center',
        headerTitleStyle: title,
        overlayAccessibilityLabel: 'button.close',
      };
      const where = `${design} ${language}`;
      assert.deepEqual(shellOptions('tabs'), { tabs: bar, phone, drawer: { ...drawer, drawerPosition: 'right' }, appBar: phone.headerStyle }, where);
      assert.deepEqual(shellOptions('drawer').drawer, { ...drawer, drawerPosition: 'right' }, where);
      for (const [as, width] of [['rail', 88], ['sidebar', 248]] as const) {
        assert.deepEqual(shellOptions(as).drawer, {
          ...drawer,
          drawerPosition: 'left',
          drawerType: 'permanent',
          drawerStyle: { width, borderRightWidth: 0, backgroundColor: THEME.colors.surface },
          // The window is 390 here: less the menu and 80 on each side.
          headerTitleContainerStyle: { maxWidth: 390 - width - 160 },
        }, `${where} ${as}`);
      }
    }
  }
  Object.assign(THEME, before);
  state.language = 'en';
});

// ------------------------------------------------- the bars with larger text
const flatStyle = (style: any): any => Object.assign({}, ...[style].flat(5).filter(Boolean));
const DENSITY = 2.625;
/** A phone with a status bar and a bottom inset of 24, at a system text size. */
function onPhone(fontScale: number, run: () => void) {
  const before = { ...THEME };
  Object.assign(state, { os: 'android', density: DENSITY, fontScale, window: { width: 390, height: 800, fontScale }, insets: { top: 24, bottom: 24, left: 0, right: 0 } });
  try {
    run();
  } finally {
    Object.assign(THEME, before);
    Object.assign(state, { os: 'web', density: undefined, fontScale: undefined, window: undefined, insets: undefined, language: 'en' });
  }
}
/** The label's room of `pixels` screen pixels under a line of `line`, as a style. */
const room = (pixels: number, line: number) => ({
  paddingBottom: (pixels + 0.001) / DENSITY,
  marginBottom: -(pixels + 0.001) / DENSITY,
  minHeight: (Math.ceil(line * DENSITY - 1e-6) + pixels + 0.001) / DENSITY,
});
/** A Khmer title's line on Android, `pixels` screen pixels tall. */
const titleLine = (pixels: number) => ({ lineHeight: pixels / DENSITY });

// Text size; the title's size and its Khmer line in pixels; the Khmer label's
// size, line and room in pixels;
// the header's height and the tab bar's in each language (none: the navigator's).
const BARS = [
  { at: 0.85, title: 28, titlePx: 144, header: undefined, km: { size: 13, line: 18, px: 8, bar: 88 }, en: { size: 10, bar: undefined } },
  { at: 1, title: 28, titlePx: 144, header: undefined, km: { size: 13, line: 18, px: 11, bar: 88 }, en: { size: 10, bar: undefined } },
  { at: 1.15, title: 28 * 1.15, titlePx: 165, header: 89, km: { size: 13 * 1.15, line: 18 * 1.15, px: 14, bar: 91 }, en: { size: 10 * 1.15, bar: 76 } },
  { at: 1.3, title: 28 * 1.3, titlePx: 187, header: 97, km: { size: 13 * 1.3, line: 18 * 1.3, px: 14, bar: 94 }, en: { size: 13, bar: 78 } },
  { at: 2, title: 28 * 1.3, titlePx: 187, header: 97, km: { size: 13 * 1.3, line: 18 * 1.3, px: 14, bar: 94 }, en: { size: 13, bar: 78 } },
];

check('larger system text: titles and tab labels stop at 1.3 times, the bars grow, and at 1 nothing changes', () => {
  for (const design of ['corporate', 'kids'] as const) {
    for (const language of ['en', 'km'] as const) {
      for (const bars of BARS) {
        onPhone(bars.at, () => {
          Object.assign(THEME, require(`../../../themes/tokens/${design}`).default);
          (THEME as any).fontSizes = { ...(THEME.fontSizes as object), h4: 28 };
          Object.assign(state, { language, isCorporate: design === 'corporate' });
          const km = language === 'km';
          const grown = bars.at > 1;
          const where = `${design} ${language} at ${bars.at}`;
          const title = { fontFamily: 'font-semi', fontSize: bars.title, color: THEME.colors.customHeaderTitle, ...(km ? titleLine(bars.titlePx) : {}) };
          const appBar = { backgroundColor: THEME.colors.customAppBar, ...(bars.header ? { height: bars.header } : {}) };
          const height = km ? bars.km.bar : bars.en.bar;
          const tabs = {
            headerShown: false,
            tabBarActiveTintColor: THEME.colors.primary,
            tabBarInactiveTintColor: THEME.colors.onSurfaceVariant,
            ...(grown ? { tabBarAllowFontScaling: false } : {}),
            tabBarStyle: {
              backgroundColor: THEME.colors.surface,
              borderTopWidth: 1,
              borderTopColor: THEME.colors.divider,
              ...(km ? { height, paddingTop: 8, paddingBottom: 30 } : height ? { height } : {}),
            },
            tabBarLabelStyle: km
              ? { fontFamily: 'font-semi', fontSize: bars.km.size, lineHeight: bars.km.line, ...room(bars.km.px, bars.at < 1 ? bars.km.line * bars.at : bars.km.line) }
              : { fontFamily: 'font-semi', fontSize: bars.en.size },
          };
          const fixed = grown ? { headerTitleAllowFontScaling: false } : {};
          const phone = { headerShown: true, headerTitleAlign: 'center', headerTitleStyle: title, ...fixed, headerShadowVisible: false, headerStyle: appBar };
          const drawer = { headerTitleAlign: 'center', headerTitleStyle: title, ...fixed, drawerPosition: 'right', overlayAccessibilityLabel: 'button.close' };
          const got = shellOptions('tabs');
          const { tabBarLabel, ...rest } = got.tabs;
          assert.equal(typeof tabBarLabel, grown ? 'function' : 'undefined', where);
          assert.deepEqual({ ...got, tabs: rest }, { tabs, phone, drawer, appBar }, where);
          if (!grown) return;
          // The label it draws: one line that shrinks to fit, to the usual size at most.
          const { props } = tabBarLabel({ color: 'from-bar', position: 'below-icon', children: 'A tab' });
          assert.deepEqual(
            [props.children, props.numberOfLines, props.adjustsFontSizeToFit, props.allowFontScaling],
            ['A tab', 1, true, false],
            where,
          );
          assert.equal(props.minimumFontScale, 1 / Math.min(bars.at, 1.3), where);
          assert.deepEqual(flatStyle(props.style), { textAlign: 'center', ...tabs.tabBarLabelStyle, color: 'from-bar' }, where);
          // Beside its icon it keeps the margins the navigator gives a label there.
          const beside = flatStyle(tabBarLabel({ color: 'from-bar', position: 'beside-icon', children: 'A tab' }).props.style);
          assert.deepEqual(beside, { ...flatStyle(props.style), marginLeft: 20, marginTop: 3 }, where);
        });
      }
    }
  }
});

check("a tab's icon and label have the same colour, lit or not, at the usual size and larger", () => {
  state.isCorporate = true;
  for (const [at, fontScale] of [['usual', 1], ['larger', 1.3]] as const) {
    onPhone(fontScale, () => {
      for (const [file, who, address, lit] of [
        [TEACHER_LAYOUT, TEACHER, '/teacher/learners/abc', 'learners/index'],
        [TEACHER_LAYOUT, TEACHER, '/teacher/scores/abc', 'scores/index'],
        [LEARNER_LAYOUT, LEARNER, '/progress/award', 'progress/index'],
      ] as const) {
        profile = who;
        path = address;
        const l = layout(file, 'tabs');
        for (const s of l.screens.filter(s => s.options.href !== null)) {
          const o = { ...l.navigator.props.screenOptions, ...s.options };
          const icon = o.tabBarIcon({ color: 'from-bar', size: 7 }).props.color;
          const label = o.tabBarLabel
            ? flatStyle(o.tabBarLabel({ color: 'from-bar', position: 'below-icon', children: s.name }).props.style).color
            : flatStyle(o.tabBarLabelStyle).color ?? 'from-bar';
          assert.equal(label, icon, `${at} ${address} ${s.name}`);
          assert.equal(icon, s.name === lit ? THEME.colors.primary : 'from-bar', `${at} ${address} ${s.name}`);
        }
      }
    });
  }
});

check('larger system text: every header either layout shows has the taller bar', () => {
  onPhone(2, () => {
    (THEME as any).fontSizes = { ...(THEME.fontSizes as object), h4: 28 };
    for (const [file, who] of [[LEARNER_LAYOUT, LEARNER], [TEACHER_LAYOUT, TEACHER]] as const) {
      profile = who;
      path = who === LEARNER ? '/home' : '/teacher';
      for (const as of ['tabs', 'drawer', 'rail', 'sidebar'] as const) {
        const l = layout(file, as);
        const shown = l.screens
          .map(s => [s.name, { ...l.navigator.props.screenOptions, ...s.options }] as const)
          .filter(([name, o]) => o.headerShown !== false && !['home', '[...old]'].includes(name) && !(as === 'tabs' && name === 'library/index'));
        assert.ok(shown.length > 0, as);
        for (const [name, o] of shown) assert.deepEqual([o.headerStyle?.height, o.headerTitleAllowFontScaling], [97, false], `${file} ${as} ${name}`);
      }
    }
  });
});

check('iOS: below a Dynamic Island the header counts a little less, and the tab bar as the navigator does', () => {
  onPhone(1.3, () => {
    Object.assign(THEME, require('../../../themes/tokens/corporate').default);
    (THEME as any).fontSizes = { ...(THEME.fontSizes as object), h4: 28 };
    Object.assign(state, { os: 'ios', language: 'en', isCorporate: true, insets: { top: 59, bottom: 34, left: 0, right: 0 } });
    const got = shellOptions('tabs');
    // 44 and the 54 counted for the status bar, and 17 for the larger title.
    assert.equal(got.appBar.height, 115);
    // 49, the inset less 4, and 5 for the larger label.
    assert.equal(got.tabs.tabBarStyle.height, 84);
  });
});

check("a page's title follows a change of the text size while it is open", () => {
  const { useHeaderTitleSize } = require('../../../components/ui/barText');
  // Text size, and the room under the title in pixels where it is given room.
  const steps = [[1, 21], [0.85, 19], [1, 21], [1.15, 27], [1, 21]] as const;
  for (const os of ['ios', 'android'] as const) {
    onPhone(1, () => {
      (THEME as any).fontSizes = { ...(THEME.fontSizes as object), h4: 28 };
      state.os = os;
      let got: any;
      const Probe = () => {
        got = useHeaderTitleSize(true);
        return null;
      };
      const r = render(h(Probe));
      for (const [fontScale, pixels] of steps) {
        Object.assign(state, { fontScale, window: { width: 390, height: 800, fontScale } });
        act(() => r.update(h(Probe)));
        const fontSize = 28 * Math.max(1, fontScale);
        const expected =
          os === 'ios'
            ? { fontSize, paddingBottom: (pixels + 0.001) / DENSITY, marginBottom: -(pixels + 0.001) / DENSITY }
            // Android: a line in whole pixels, which the system scales below 1.
            : { fontSize, lineHeight: Math.ceil(1.95 * fontSize * DENSITY) / DENSITY };
        assert.deepEqual(got, expected, `${os} at ${fontScale}`);
      }
    });
  }
});

check('a page with a title of its own: the same size, room by the title and not the language', () => {
  const { useHeaderTitleSize } = require('../../../components/ui/barText');
  const sizeOf = (khmer: boolean) => {
    let got: unknown;
    const Probe = () => {
      got = useHeaderTitleSize(khmer);
      return null;
    };
    render(h(Probe));
    return got;
  };
  for (const [at, fontSize, pixels] of [[1, 28, 144], [2, 28 * 1.3, 187]] as const) {
    onPhone(at, () => {
      (THEME as any).fontSizes = { ...(THEME.fontSizes as object), h4: 28 };
      assert.deepEqual(sizeOf(false), { fontSize }, `Latin at ${at}`);
      assert.deepEqual(sizeOf(true), { fontSize, ...titleLine(pixels) }, `Khmer at ${at}`);
    });
  }
});

/** Every pair of sizes the app asks room for: size, line height, lines. */
const SIZES: Array<[number, number | undefined, number]> = [
  // Header titles and the tab label.
  [28, undefined, 1], [18, undefined, 1], [13, 18, 1],
  // The side menu and the tier chip.
  [16, 26, 1], [15, 24, 1], [13, 21, 1], [13, 20, 1],
  // Buttons: two lines in Khmer, one otherwise.
  [14, 24, 2], [13, 23, 2], [16, 28, 2], [18, 32, 2], [14, 25, 2], [16, 27, 2], [14, 23, 2], [15, 20, 1],
  // The small certificate's name.
  [18, 30, 2], [24, 40, 2],
  // Not a pair the app asks for: one where the next line's limit is reached.
  [15, 22, 2],
];

/**
 * A line's height in pixels as Android counts it: by line height, then for the
 * densities 1.5, 2.4, 2.625 and 3, each at the text sizes 1, 1.1, 1.2, 1.3 and 2.
 */
const LINE_PIXELS: Record<number, number[][]> = {
  18: [[27, 30, 33, 36, 54], [44, 48, 52, 57, 87], [48, 52, 57, 62, 95], [54, 60, 65, 71, 108]],
  20: [[30, 33, 36, 39, 60], [48, 53, 58, 63, 96], [53, 58, 63, 69, 105], [60, 66, 72, 78, 120]],
  21: [[32, 35, 38, 41, 63], [51, 56, 61, 66, 101], [56, 61, 67, 72, 111], [63, 70, 76, 82, 126]],
  24: [[36, 40, 44, 47, 72], [58, 64, 70, 75, 116], [63, 70, 76, 82, 126], [72, 80, 87, 94, 144]],
  26: [[39, 43, 47, 51, 78], [63, 69, 75, 82, 125], [69, 76, 82, 89, 137], [78, 86, 94, 102, 156]],
};

check('on Android a one-line text with room is as tall as its line and the room, in whole pixels', () => {
  const { khmerRoom } = require('../../../components/ui/khmerRoom');
  const { useHeaderTitleSize } = require('../../../components/ui/barText');
  let given = 0;
  // A phone hands over 32-bit numbers.
  for (const [d, density] of [1.5, Math.fround(2.4), 2.625, 3].entries()) {
    for (const [s, fontScale] of [1, Math.fround(1.1), Math.fround(1.2), 1.3, 2].entries()) {
      for (const [size, line, lines] of SIZES) {
        for (const os of ['android', 'ios', 'web']) {
          const where = `${os} ${size}/${line} x${lines} at density ${density}, text ${fontScale}`;
          Object.assign(state, { os, density, fontScale });
          const got = khmerRoom(size, line, lines);
          if (os !== 'android' || lines > 1 || line === undefined) {
            assert.equal(got?.minHeight, undefined, where);
            if (got) assert.deepEqual(Object.keys(got), ['paddingBottom', 'marginBottom'], where);
            continue;
          }
          if (!got) continue;
          given += 1;
          const units = Math.floor(got.paddingBottom * density);
          const pixels = got.minHeight * density;
          assert.equal(Math.floor(pixels), LINE_PIXELS[line][d][s] + units, where);
          assert.ok(pixels - Math.floor(pixels) > 1e-4 && pixels - Math.floor(pixels) < 0.01, `${where}: not just above a pixel`);
        }
      }
      // A title has no line height: on Android it is given one, and no room.
      for (const size of [28, 18]) {
        Object.assign(state, { os: 'android', density, fontScale, window: { width: 390, height: 800, fontScale } });
        const before = THEME.fontSizes;
        (THEME as any).fontSizes = { ...(before as object), h4: size };
        let got: any;
        const Probe = () => {
          got = useHeaderTitleSize(true);
          return null;
        };
        render(h(Probe));
        (THEME as any).fontSizes = before;
        const pixels = got.lineHeight * density;
        assert.ok(Math.abs(pixels - Math.round(pixels)) < 1e-6, `title line of ${pixels} pixels`);
        assert.ok(got.lineHeight >= 1.95 * got.fontSize - 1e-9, 'title line tall enough');
        assert.deepEqual(Object.keys(got), ['fontSize', 'lineHeight']);
      }
    }
  }
  assert.ok(given > 20, 'sizes with room were checked');
  Object.assign(state, { os: 'web', density: undefined, fontScale: undefined, window: undefined });
});

// ------------------------------------------- titles beside the rail and menu
check('beside the rail or side menu a title stays 80 clear of each side of the header; without one, as before', () => {
  profile = TEACHER;
  path = '/teacher';
  state.isCorporate = true;
  const Home = () => require('../../../../app/(app)/(home)/home/_layout').default;
  nav('stack');
  extra['expo-router'] = { ...(extra['expo-router'] as object), Stack: nav('stack') };
  services.useSetting = () => ({ updateResourcePath: () => undefined });
  const lessonTitles = () => {
    navigators = [];
    screens = [];
    render(h(Home()));
    return [navigators[0].props.screenOptions.headerTitleStyle, ...screens.map(s => s.options?.headerTitleStyle).filter(Boolean)].map(s => s.maxWidth);
  };
  try {
    for (const [as, windowWidth, widest] of [['rail', 820, 572], ['sidebar', 1280, 872], ['sidebar', 1600, 1192], ['tabs', 390, undefined], ['drawer', 1280, undefined]] as const) {
      state.window = { width: windowWidth, height: 800 };
      for (const file of [TEACHER_LAYOUT, LEARNER_LAYOUT]) {
        profile = file === TEACHER_LAYOUT ? TEACHER : LEARNER;
        const l = layout(file, as);
        if (as === 'tabs') continue;
        const shown = l.screens.map(s => ({ ...l.navigator.props.screenOptions, ...s.options }));
        for (const o of shown) assert.equal(o.headerTitleContainerStyle?.maxWidth, widest, `${file} ${as} ${windowWidth}`);
      }
      shell = as;
      // The web's stack header: the limit is in each title's own style.
      const titles = lessonTitles();
      assert.ok(titles.length >= 3, 'the shared title style and the two child pages');
      assert.deepEqual([...new Set(titles)], [widest], `lesson pages ${as} ${windowWidth}`);
      state.os = 'android';
      assert.deepEqual([...new Set(lessonTitles())], [undefined], `Android ${as}`);
      state.os = 'web';
    }
  } finally {
    Object.assign(state, { os: 'web', window: undefined });
  }
});

// --------------------------------------------- room for the lowest Khmer signs
const KHMER_NAME = 'ស្រីពៅ សុខ';
/** The one-line (or counted-line) texts drawn, each with its room. */
const roomOf = (r: ReactTestRenderer) => {
  const seen = new Map<string, unknown>();
  r.root
    .findAll(n => typeof n.type !== 'string' && n.props.numberOfLines !== undefined && n.props.children !== undefined)
    .forEach(n => {
      const style = flatStyle(n.props.style);
      const content = [n.props.children].flat().join('');
      if (!seen.has(content)) seen.set(content, style.paddingBottom === undefined ? null : [style.paddingBottom, style.marginBottom]);
    });
  return Object.fromEntries(seen);
};

check('the room below a Khmer text: by size, line height and lines', () => {
  const { khmerRoom, hasKhmer } = require('../../../components/ui/khmerRoom');
  const cases: Array<[number, number | undefined, number | undefined, number]> = [
    [28, undefined, undefined, 8], [13, 18, 1, 4], [13, 20, 1, 3], [13, 21, 1, 2], [15, 24, 1, 3],
    [16, 26, 1, 3], [16, 28, 2, 2], [18, 30, 2, 3], [18, 32, 2, 2], [14, 22, 2, 2], [14, 40, 1, 0],
  ];
  for (const [size, line, lines, room] of cases) {
    assert.deepEqual(khmerRoom(size, line, lines), room ? { paddingBottom: room, marginBottom: -room } : undefined, `${size}/${line} x${lines}`);
  }
  assert.equal(hasKhmer(KHMER_NAME), true);
  assert.equal(hasKhmer('Dara Sok'), false);
});

check('on a phone the room is whole pixels, enough for the text at the system size, and no line below shows', () => {
  const { khmerRoom } = require('../../../components/ui/khmerRoom');
  state.os = 'android';
  for (const density of [1, 1.33125, 1.5, 2, 2.625, 2.75, 3, 3.5]) {
    for (const fontScale of [0.85, 1, 1.3, 2]) {
      Object.assign(state, { density, fontScale });
      for (const [size, line, lines] of SIZES) {
        for (const follows of [true, false]) {
          const where = `${size}/${line} x${lines} at density ${density}, text ${fontScale}, follows ${follows}`;
          const scale = follows ? fontScale : 1;
          const s = size * scale;
          const l = (line ?? 1.36 * size) * scale;
          const needed = Math.ceil(0.96 * s - l / 2) * density;
          const limit = lines > 1 ? (l / 2 - 0.61 * s) * density : Infinity;
          const got = khmerRoom(size, line, lines, follows);
          if (needed <= 0 || limit < 1) {
            assert.equal(got, undefined, where);
            continue;
          }
          // What React Native makes of it: a 32-bit float in pixels, rounded down.
          const raw = Math.fround(Math.fround(got.paddingBottom) * density);
          const pixels = Math.floor(raw);
          assert.ok(raw - pixels < 0.01, `${where}: ${raw} is not just above a pixel`);
          // Above the pixel, not on it: a float a hair below would lose it.
          assert.ok(got.paddingBottom * density - pixels > 1e-4, where);
          assert.equal(got.marginBottom, -got.paddingBottom, where);
          assert.equal(pixels, Math.min(Math.ceil(needed - 1e-6), Math.floor(limit + 1e-6)), where);
        }
      }
    }
  }
  // The case seen on a device: 4 points are 10.5 pixels.
  Object.assign(state, { density: 2.625, fontScale: 1 });
  assert.equal(Math.floor(khmerRoom(13, 18).paddingBottom * 2.625), 11);
  // On the web the density and the text size are not asked.
  Object.assign(state, { os: 'web', density: 2.625, fontScale: 2 });
  assert.deepEqual(khmerRoom(13, 18), { paddingBottom: 4, marginBottom: -4 });
  assert.deepEqual(khmerRoom(18, 32, 2), { paddingBottom: 2, marginBottom: -2 });
  Object.assign(state, { density: undefined, fontScale: undefined });
});

check('the side menu gives its three kinds of one-line text room when they are Khmer', () => {
  state.isCorporate = true;
  profile = { ...TEACHER, studentfirstname: KHMER_NAME, studentlastname: '' };
  state.language = 'km';
  const words = require('../../../locales/km.json');
  const khmerOf = (key: string): string => key.split('.').reduce((o, k) => o[k], words);
  const i18n = extra['react-i18next'] as { useTranslation: () => unknown };
  const answersKeys = i18n.useTranslation;
  i18n.useTranslation = () => ({ t: khmerOf });
  try {
    const khmer = roomOf(sidebar('index'));
    assert.deepEqual(khmer[KHMER_NAME], [3, -3], 'a Khmer name');
    for (const key of ['teacher.nav.cohort', 'teacher.nav.learners', 'teacher.nav.scores', 'drawer.logout']) {
      // An entry: 16 on a line of 26.
      assert.deepEqual(khmer[khmerOf(key)], [3, -3], key);
    }
    // 13 on a line of 21.
    assert.deepEqual(khmer[khmerOf('drawer.profileAndSettings')], [2, -2], 'Profile and settings');
    profile = TEACHER;
    assert.equal(roomOf(sidebar('index'))['Dara Sok'], null, 'a Latin name');
  } finally {
    i18n.useTranslation = answersKeys;
    state.language = 'en';
  }
});

check("the lesson pages' header titles get room in Khmer only", () => {
  nav('stack');
  extra['expo-router'] = { ...(extra['expo-router'] as object), Stack: nav('stack') };
  services.useSetting = () => ({ updateResourcePath: () => undefined });
  const Home = require('../../../../app/(app)/(home)/home/_layout').default;
  const titles = () => {
    navigators = [];
    screens = [];
    render(h(Home));
    const all = [navigators[0].props.screenOptions.headerTitleStyle, ...screens.map(s => s.options?.headerTitleStyle).filter(Boolean)];
    return [...new Set(all.map(t => JSON.stringify([t.fontSize, t.paddingBottom, t.marginBottom])))];
  };
  state.isCorporate = true;
  const sizes = THEME.fontSizes as any;
  const room = (size: number) => Math.ceil(0.96 * size - (1.36 * size) / 2);
  state.language = 'en';
  assert.deepEqual(titles(), [sizes.h4, sizes.subtitle].map(size => JSON.stringify([size, undefined, undefined])));
  state.language = 'km';
  assert.deepEqual(titles(), [sizes.h4, sizes.subtitle].map(size => JSON.stringify([size, room(size), -room(size)])));
  state.language = 'en';
});

check('the tier chip, a button and the small certificate: room for Khmer only', () => {
  state.isCorporate = true;
  const TierChip = require('../../../components/ui/TierChip').default;
  const AppButton = require('../../../components/ui/AppButton').default;
  const Mini = require('../../../screens/MyProgress/certificates/MiniCertificate').default;
  const chip = () => roomOf(render(h(TierChip, { label: 'Tier', backgroundColor: 'b', color: 'c' })))['Tier'];
  const label = () => {
    const r = render(h(AppButton, { label: 'Go', size: 'md' }));
    const node = r.root.findAll(n => '$fontSize' in n.props)[0].props;
    return node.style ? [node.style.paddingBottom, node.style.marginBottom] : null;
  };
  const name = (who: string, large: boolean) => {
    const r = render(h(Mini, { name: who, code: 'c', large }));
    const style = flatStyle(r.root.findAll(n => n.props.numberOfLines === 2)[0].props.style);
    return [style.fontSize, style.lineHeight, style.paddingBottom ?? 0, style.marginBottom ?? 0];
  };
  state.language = 'en';
  assert.equal(chip(), null);
  assert.equal(label(), null);
  assert.deepEqual(name('Dara Sok', false), [18, 26, 0, 0]);
  assert.deepEqual(name('Dara Sok', true), [24, 32, 0, 0]);
  // The name decides for the certificate, not the interface's language.
  assert.deepEqual(name(KHMER_NAME, false), [18, 30, 3, -3]);
  assert.deepEqual(name(KHMER_NAME, true), [24, 40, 4, -4]);
  state.language = 'km';
  assert.deepEqual(chip(), [3, -3]);
  // 14 on 14 * 26 / 16 = 23: two lines allow 2.
  assert.deepEqual(label(), [2, -2]);
  assert.deepEqual(name('Dara Sok', false), [18, 26, 0, 0]);
  state.language = 'en';
});

check('the drawer shells: which pages have a header, where the title stands, the menu button', () => {
  profile = TEACHER;
  path = '/teacher';
  for (const [as, corporate, content] of [['drawer', false, 'CustomDrawer'], ['rail', true, 'NavRail'], ['sidebar', true, 'NavSidebar']] as const) {
    state.isCorporate = corporate;
    const l = layout(TEACHER_LAYOUT, as);
    const permanent = as !== 'drawer';
    const o = l.navigator.props.screenOptions;
    assert.equal(l.navigator.props.backBehavior, 'history');
    assert.equal(l.navigator.props.drawerContent({}).type.name, content);
    assert.deepEqual([o.headerTitleAlign, o.drawerPosition], [corporate ? 'center' : 'left', permanent ? 'left' : 'right']);
    assert.equal(o.headerRight?.().type.name, permanent ? undefined : 'DrawerButton');
    assert.equal(o.headerLeft(), null);
    const myClass = corporate ? 'teacher.nav.cohort' : 'teacher.nav.class';
    assert.deepEqual(
      l.screens.map(s => [s.name, s.options.title, s.options.headerShown, s.options.headerLeft?.().props.parent]),
      [
        ['index', myClass, !permanent, undefined],
        ['learners/index', 'teacher.nav.learners', !permanent, undefined],
        ['scores/index', 'teacher.nav.scores', !permanent, undefined],
        ['profile', 'drawer.profile', undefined, undefined],
        ['learners/[studentid]', 'teacher.nav.learners', true, '/teacher/learners'],
        ['scores/[lessonid]', 'teacher.nav.scores', true, '/teacher/scores'],
        ['scores/module/[levelid]', 'screen.level.moduleQuiz.chip', true, '/teacher/scores'],
        ['preview', undefined, false, undefined],
        ['[...old]', undefined, false, undefined],
      ],
    );
  }
});

// ------------------------------------------------------------------ addresses
check('each address draws its page inside the offline frame', () => {
  extra['@/screens'] = new Proxy(
    { __esModule: true },
    {
      get: (target: any, name: string) => {
        if (name in target) return true;
        const dir = name === 'StudentProfileScreen' ? '../../StudentProfile' : '..';
        return require(`${dir}/${name}`).default;
      },
    },
  );
  profile = TEACHER;
  // The pages' data: nothing has been answered yet.
  const loading = { now: new Date(0), loading: true, stale: false, unavailable: null, refresh: async () => undefined };
  Object.assign(services, {
    useTeacherClass: () => ({ answer: loading, classes: [], choose: () => undefined }),
    useTeacherOverview: () => loading,
    useTeacherLearner: () => loading,
    useTeacherModule: () => loading,
    useTeacherModuleChoice: () => ({ choose: () => undefined }),
    useTeacherQuiz: () => loading,
  });
  extra['@/redux/slices'] = {
    ...(extra['@/redux/slices'] as object),
    getTeacherChoice: () => ({ sort: 'name' }),
    TeacherChoiceActions: {},
    getTeacherEntry: () => () => undefined,
    teacherKeys: { classes: 'classes', overview: (id: string) => id },
  };
  extra['expo-router'] = { ...(extra['expo-router'] as object), useLocalSearchParams: () => ({ studentid: 'abc' }) };
  for (const [file, testID] of [
    ['index', 'teacher-my-class'],
    ['learners/index', 'teacher-learners'],
    ['learners/[studentid]', 'teacher-learner'],
    ['scores/index', 'teacher-scores'],
    ['scores/[lessonid]', 'teacher-quiz-scores'],
    ['scores/module/[levelid]', 'teacher-quiz-scores'],
  ]) {
    const r = render(h(require(`../../../../app/(app)/teacher/${file}`).default));
    const frame = r.root.findByType('frame' as any);
    assert.equal(frame.findAll(n => typeof n.type === 'string' && n.props['data-testid'] === testID).length, 1, file);
  }
});

check('an old or unknown address below /teacher goes to /teacher, leaving no history', () => {
  let reset: unknown;
  navigation = { reset: (next: unknown) => (reset = next) };
  render(h(require('../../../../app/(app)/teacher/[...old]').default));
  assert.deepEqual(reset, { index: 0, routes: [{ name: 'index' }] });
  navigation = undefined;
});

check('sign-in and a restored session take a teacher to /teacher', () => {
  const { routeForProfile, startRoute } = require('../../../services/session');
  assert.equal(routeForProfile({ schooluserrole: 2 }), '/teacher');
  assert.equal(startRoute({ accessToken: 't', profile: { schooluserrole: 2 } }), '/teacher');
});

// ----------------------------------------------------------------------- Back
/** A navigator's state kept by React Navigation's own tab router, with history. */
function history(...visited: string[]) {
  const routeNames = ADDRESSES.map(a => a[1]);
  const router = TabRouter({ backBehavior: 'history' });
  const options = { routeNames, routeParamList: {}, routeGetIdList: {} };
  let s: any = router.getInitialState(options);
  // A directly opened page: the history holds that page alone.
  const first = s.routes.findIndex((r: any) => r.name === visited[0]);
  s = { ...s, index: first, history: [{ type: 'route', key: s.routes[first].key }] };
  for (const name of visited.slice(1))
    s = router.getStateForAction(s, CommonActions.navigate(name), options);
  return {
    getState: () => s,
    goBack: () => {
      s = router.getStateForAction(s, CommonActions.goBack(), options);
    },
    at: () => s.routes[s.index].name,
  };
}
function back(parent: string) {
  backListeners = [];
  went = [];
  const Back = require('../TeacherBackButton').default;
  return render(h(Back, { parent }));
}
const pressBack = (r: ReactTestRenderer) => act(() => r.root.findByType('button' as any).props.onClick());

for (const [visited, parent, expected] of [
  [['learners/index', 'learners/[studentid]'], '/teacher/learners', 'learners/index'],
  [['index', 'learners/[studentid]'], '/teacher/learners', 'index'],
  [['scores/index', 'scores/[lessonid]', 'learners/[studentid]'], '/teacher/learners', 'scores/[lessonid]'],
] as const) {
  check(`Back after ${visited.join(' > ')} returns to ${expected}`, () => {
    for (const android of [false, true]) {
      navigation = history(...visited);
      const r = back(parent);
      if (android) {
        assert.equal(backListeners.length, 1);
        // Not handled here: the navigator goes back through the same history.
        assert.equal(backListeners[0](), false);
      } else {
        pressBack(r);
        assert.equal(navigation.at(), expected);
      }
      assert.deepEqual(went, []);
      act(() => r.unmount());
      assert.equal(backListeners.length, 0, 'the listener is removed');
    }
    navigation = undefined;
  });
}

check('Back on a page opened directly goes to its parent', () => {
  for (const [route, parent] of [['learners/[studentid]', '/teacher/learners'], ['scores/[lessonid]', '/teacher/scores'], ['scores/module/[levelid]', '/teacher/scores']]) {
    navigation = history(route);
    pressBack(back(parent));
    assert.deepEqual(went, [parent]);
    went = [];
    assert.equal(backListeners[0](), true, "Android's Back is handled");
    assert.deepEqual(went, [parent]);
  }
  navigation = undefined;
});

check("an open drawer's history entry is not a page to go back to", () => {
  const only = history('learners/[studentid]');
  const state_ = only.getState();
  navigation = { getState: () => ({ ...state_, history: [...state_.history, { type: 'drawer', status: 'open' }] }), goBack: () => assert.fail('nothing to go back to') };
  pressBack(back('/teacher/learners'));
  assert.deepEqual(went, ['/teacher/learners']);
  navigation = undefined;
});

// -------------------------------------------------------------------- profile
/** Every piece of text on the page, in order. */
const words = (r: ReactTestRenderer) =>
  r.root.findAll(n => typeof n.type === 'string' && n.children.length === 1 && typeof n.children[0] === 'string').map(n => n.children[0] as string);
const stops = (r: ReactTestRenderer) =>
  r.root.findAll(n => typeof n.type === 'string' && typeof n.props['aria-label'] === 'string').map(n => n.props['aria-label']);
const profilePage = () => render(h(require('../../StudentProfile/StudentProfileScreen').default));
const P = 'screen.profile.';

check('kids: a teacher sees their id and the grown deer, and first name, last name, school and mobile number', () => {
  state.isCorporate = false;
  profile = TEACHER;
  const r = profilePage();
  assert.deepEqual(stops(r), [
    `${P}hiLabel Dara Sok, ${P}teacherIdLabel: teacher.one`,
    `${P}firstNameLabel, Dara`,
    `${P}lastNameLabel, Sok`,
    `${P}schooNameLabel, Sunflower School`,
    `${P}mobileNumberLabel, 012`,
  ]);
  assert.deepEqual(r.root.findAll(n => n.type === ('img' as any)).map(n => n.props.source.uri), ['assets_edtech/SampleProfile']);
  assert.ok(!words(r).some(w => w.includes('memberSinceLabel') || w.includes('dateOfBirth')));
});

check("kids: a learner's rows are what they were", () => {
  state.isCorporate = false;
  profile = LEARNER;
  const r = profilePage();
  assert.deepEqual(stops(r), [
    `${P}hiLabel Dara Sok, ${P}studentIdLabel: dara.sok, ${P}memberSinceLabel: 2 Jan 2026`,
    `${P}firstNameLabel, Dara`,
    `${P}lastNameLabel, Sok`,
    `${P}dateOfBirthLabel, ${P}n/a`,
    `${P}mobileNumberLabel, 012`,
  ]);
  assert.deepEqual(r.root.findAll(n => n.type === ('img' as any)).map(n => n.props.source.uri), ['assets/Profile']);
});

for (const [who, p, expected] of [
  ['a teacher', TEACHER, [
    `${P}header`, 'Dara Sok', 'DS', `${P}teacherIdLabel`, 'teacher.one', `${P}personalDetailTitle`,
    `${P}firstNameLabel`, 'Dara', `${P}lastNameLabel`, 'Sok', `${P}schooNameLabel`, 'Sunflower School',
    `${P}contactDetailTitle`, `${P}mobileNumberLabel`, '012',
  ]],
  ['a learner', LEARNER, [
    `${P}header`, 'Dara Sok', 'DS', 'dara.sok', `${P}memberSinceLabel · 2 Jan 2026`, `${P}personalDetailTitle`,
    `${P}firstNameLabel`, 'Dara', `${P}lastNameLabel`, 'Sok', `${P}dateOfBirthLabel`, `${P}n/a`,
    `${P}contactDetailTitle`, `${P}mobileNumberLabel`, '012',
  ]],
] as const) {
  check(`corporate: ${who}'s page says exactly this`, () => {
    state.isCorporate = true;
    profile = p;
    assert.deepEqual(words(profilePage()), expected);
  });
}

done();
