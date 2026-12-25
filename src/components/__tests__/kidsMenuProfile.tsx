/**
 * The kids menu, profile and dialogs, rendered:
 *  - a learner's menu lists Home, My progress, Profile, and marks the page
 *    being shown (award and certificate pages count as My progress);
 *  - Log out asks first, for learners and teachers;
 *  - a missing name prints nothing odd, a long Khmer name stays one stop;
 *  - no dialog is wider than a phone.
 *
 * Plain script run by `tsx` (package.json `test:kidsaccount`). Exits non-zero
 * on the first failure.
 */
import { act, assert, check, done, extra, h, render, services, state, THEME, Pass, Box } from '../ui/__tests__/a11yHarness';
import type { ReactTestInstance, ReactTestRenderer } from '../ui/__tests__/a11yHarness';
import kidsTokens from '../../themes/tokens/kids';

let width = 390;
let path = '/home/courses';
let lang = 'en';
let logouts = 0;
/** What the menu rows did, in order. */
let did: string[] = [];
let drawerStatus = 'open';
const DrawerStatusContext = require('react').createContext(undefined);
let profile: Record<string, unknown> = {};
state.isCorporate = false;
Object.assign(THEME, kidsTokens, {
  breakpoints: { DEFAULT_MIN_WIDTH: 768 },
  layouts: { ...THEME.layouts, divider: 2, defaultRadius: 8, defaultComponentSize: 64, xlarge: 24, pageVerticalPadding: 8 },
});

const Module = require('node:module');
const load = Module._load;
Module._load = function (request: string, ...rest: unknown[]) {
  const loaded = load.call(this, request, ...rest);
  if (request === 'react-native')
    return new Proxy(loaded, {
      get: (target, k) => (k === 'useWindowDimensions' ? () => ({ width, height: 800 }) : target[k]),
    });
  return loaded;
};

const text = (p: any) => h('span', null, p.children);
const button = (p: any) => h('button', { onClick: p.onPress }, p.children ?? p.label);
const images = (from: string) => ({
  __esModule: true,
  Images: new Proxy({}, { get: (_t, name) => ({ uri: `${from}/${String(name)}` }) }),
});
extra['@/assets_edtech'] = images('assets_edtech');
extra['@/assets'] = images('assets');
extra['@expo/vector-icons'] = { __esModule: true, MaterialIcons: () => null, MaterialCommunityIcons: () => null };
extra['@react-navigation/drawer'] = {
  __esModule: true,
  DrawerContentScrollView: Pass,
  useDrawerStatus: () => drawerStatus,
  DrawerStatusContext,
};
extra['expo-router'] = {
  __esModule: true,
  usePathname: () => path,
  router: { navigate: (to: string) => did.push(`page ${to}`), push: (to: string) => did.push(`page ${to}`) },
  useNavigation: () => ({ setOptions: () => undefined }),
};
extra['react-i18next'] = { __esModule: true, useTranslation: () => ({ t: lang === 'en' ? (k: string) => k : (k: string) => `km:${k}` }) };
for (const name of ['./texts/H4', './texts/H5', './texts/H6', './texts/SH3'])
  extra[name] = { __esModule: true, default: text };
extra['@react-navigation/native'] = { __esModule: true, DrawerActions: { toggleDrawer: () => ({}) } };
extra['./IconButton'] = { __esModule: true, default: (p: any) => h('button', { 'aria-label': p.accessibilityLabel }) };
extra['@/redux/slices'] = {
  __esModule: true,
  getProfile: () => profile,
  getSelectedLanguage: (s: { setting: { language: string } }) => s.setting.language,
};
extra['./buttons/FilledButton'] = { __esModule: true, default: button };
extra['./buttons/OutlineButton'] = { __esModule: true, default: button };
extra['./AppButton'] = { __esModule: true, default: button };
extra['./ui/AppButton'] = { __esModule: true, default: button };
extra['@/components'] = {
  __esModule: true,
  get StudentProfileCard() {
    return require('../StudentProfileCard').default;
  },
  LayoutScrollView: Pass,
  DefaultBackgroundImage: () => null,
  Container: Pass,
  Chip: () => null,
  EyebrowText: Pass,
  SizedBox: Box,
  H3: text,
  H4: text,
  FilledButton: button,
  AppButton: button,
};
Object.assign(services, {
  useFont: (weight?: string) => `font-${weight ?? 'normal'}`,
  useAuth: () => ({ profile, logout: () => (logouts += 1) }),
  useSyncContent: () => ({ downloadContentFromRpi: () => did.push('download') }),
});

const LEARNER = { schooluserrole: 4, studentfirstname: 'Dara', studentlastname: 'Sok', schoolusername: 'dara.sok' };
const TEACHER = { ...LEARNER, schooluserrole: 2, schoolusername: 'teacher.one' };

const drawer = () =>
  render(h(require('../CustomDrawer').default, { state: { index: 0, routes: [{ name: 'home' }] } }));
const rows = (r: ReactTestRenderer): ReactTestInstance[] =>
  r.root.findAll(n => typeof n.type !== 'string' && n.props.accessibilityRole === 'button' && typeof n.props.style === 'object' && n.props.style?.borderLeftWidth === 4);
/** One entry per row: react-native-web wraps a Pressable in layers that repeat its props. */
const menu = (r: ReactTestRenderer) => {
  const seen = new Map<string, ReactTestInstance>();
  rows(r).forEach(n => seen.has(n.props.accessibilityLabel) || seen.set(n.props.accessibilityLabel, n));
  return [...seen.values()];
};
const current = (r: ReactTestRenderer) =>
  menu(r).filter(n => n.props.accessibilityState?.selected).map(n => n.props.accessibilityLabel);
const everything = (r: ReactTestRenderer) => JSON.stringify(r.toJSON());

check("a learner's menu: Home, My progress, Profile, then Logout", () => {
  profile = LEARNER;
  path = '/home/courses';
  const r = drawer();
  assert.deepEqual(menu(r).map(n => n.props.accessibilityLabel), ['drawer.home', 'screen.myProgress.title', 'drawer.profile', 'drawer.logout']);
  menu(r).forEach(n => assert.ok(n.props.style.minHeight >= 48));
});

for (const [at, label] of [
  ['/progress', 'screen.myProgress.title'],
  ['/progress/award', 'screen.myProgress.title'],
  ['/progress/certificate', 'screen.myProgress.title'],
  ['/home/lessons', 'drawer.home'],
  ['/profile', 'drawer.profile'],
]) {
  check(`on ${at} only "${label}" is selected, with a fill and a bar`, () => {
    profile = LEARNER;
    path = at;
    const r = drawer();
    assert.deepEqual(current(r), [label]);
    for (const row of menu(r)) {
      const on = row.props.accessibilityLabel === label;
      assert.equal(row.props.style.borderLeftColor, on ? kidsTokens.colors.primary : 'transparent');
      assert.equal(row.props.style.backgroundColor, on ? kidsTokens.colors.primaryLight : 'transparent');
    }
  });
}

check("a teacher's menu keeps its three items and marks the one shown", () => {
  profile = TEACHER;
  path = '/teacher/score';
  const r = drawer();
  assert.deepEqual(menu(r).map(n => n.props.accessibilityLabel), ['drawer.teacherDashboard', 'drawer.teacherTestScore', 'drawer.teacherDownload', 'drawer.logout']);
  assert.deepEqual(current(r), ['drawer.teacherTestScore']);
});

for (const [who, p] of [['learner', LEARNER], ['teacher', TEACHER]] as const) {
  check(`${who}: Logout asks first, and only the dialog's Logout ends the session`, () => {
    profile = p;
    logouts = 0;
    const r = drawer();
    const dialog = () => r.root.findByType('modal' as any);
    const press = () => act(() => menu(r).find(n => n.props.accessibilityLabel === 'drawer.logout')!.props.onPress());
    const inDialog = (label: string) =>
      act(() => r.root.findAll(n => n.type === ('button' as any) && n.children[0] === label)[0].props.onClick());
    press();
    assert.equal(dialog().props.visible, true);
    assert.equal(logouts, 0);
    inDialog('button.cancel');
    assert.equal(logouts, 0);
    assert.equal(dialog().props.visible, false);
    press();
    inDialog('drawer.logout');
    assert.equal(logouts, 1);
  });
}

for (const [who, p, expected] of [
  ['learner', LEARNER, ['page /home/subjects', 'page /progress', 'page /profile']],
  // "Download" is something to do, not a page to open.
  ['teacher', TEACHER, ['page teacher/dashboard', 'page teacher/score', 'download']],
] as const) {
  check(`${who}: each menu row does its own thing when pressed`, () => {
    profile = p;
    const r = drawer();
    const pages = menu(r).filter(n => n.props.accessibilityLabel !== 'drawer.logout');
    did = [];
    pages.forEach(n => act(() => n.props.onPress()));
    assert.deepEqual(did, expected);
  });
}

const menuBox = (r: ReactTestRenderer) => r.root.findAll(n => n.props.testID === 'kids-menu' && typeof n.type !== 'string')[0];
for (const os of ['web', 'android']) {
  check(`${os}: a closed menu is out of reach, an open one is not`, () => {
    profile = LEARNER;
    state.os = os;
    for (const status of ['closed', 'open']) {
      drawerStatus = status;
      const { style, importantForAccessibility, accessibilityElementsHidden } = menuBox(drawer()).props;
      const closed = status === 'closed';
      if (os === 'web') {
        assert.equal(style.visibility, closed ? 'hidden' : 'visible');
        assert.equal(style.transitionDelay, undefined, 'at once');
      } else {
        assert.equal(importantForAccessibility, closed ? 'no-hide-descendants' : 'auto');
        assert.equal(accessibilityElementsHidden, closed);
      }
    }
    state.os = 'web';
  });
}

check('the current row is bold, the others are not', () => {
  profile = LEARNER;
  path = '/profile';
  const r = drawer();
  const fontOf = (label: string) =>
    r.root.findAll(n => typeof n.type === 'string' && n.children.length === 1 && n.children[0] === label)[0];
  const family = (label: string) => JSON.stringify(fontOf(label).props.style);
  assert.ok(family('drawer.profile').includes('font-bold'));
  assert.ok(family('drawer.home').includes('font-semi'));
});

check('the web is told the current page', () => {
  profile = LEARNER;
  path = '/profile';
  const marked = drawer()
    .root.findAll(n => typeof n.type === 'string' && n.props['aria-current'] !== undefined)
    .map(n => [n.props['aria-current'], n.props['aria-label']]);
  assert.deepEqual(marked, [['page', 'drawer.profile']]);
});

for (const [who, p, key] of [
  ['a learner', LEARNER, 'screen.profile.studentIdLabel'],
  ['a teacher', TEACHER, 'screen.profile.teacherIdLabel'],
] as const) {
  check(`the menu header names the id of ${who}`, () => {
    profile = p;
    assert.ok(everything(drawer()).includes(`${key}: ${p.schoolusername}`));
  });
}

check('corporate teachers get the same menu, and Logout asks first', () => {
  state.isCorporate = true;
  profile = TEACHER;
  logouts = 0;
  const r = drawer();
  act(() => menu(r).find(n => n.props.accessibilityLabel === 'drawer.logout')!.props.onPress());
  assert.equal(r.root.findByType('modal' as any).props.visible, true);
  assert.equal(logouts, 0);
  state.isCorporate = false;
});

for (const [who, p, name] of [
  ['a learner', LEARNER, 'drawer.home, screen.myProgress.title, drawer.profile'],
  ['a teacher', TEACHER, 'drawer.teacherDashboard, drawer.teacherTestScore'],
] as const) {
  check(`the menu button of ${who} is named after the pages in the menu`, () => {
    profile = p;
    const r = render(h(require('../buttons/DrawerButton').default));
    assert.equal(r.root.findByType('button' as any).props['aria-label'], name);
  });
}

check('a menu with no names prints neither "undefined" nor an empty line', () => {
  profile = { schooluserrole: 4 };
  const r = drawer();
  assert.ok(!everything(r).includes('undefined'));
  assert.ok(!everything(r).includes('studentIdLabel'));
});

const profileScreen = () => render(h(require('../../screens/StudentProfile/StudentProfileScreen').default));
const stops = (r: ReactTestRenderer) =>
  r.root.findAll(n => typeof n.type === 'string' && typeof n.props['aria-label'] === 'string').map(n => n.props['aria-label']);

const pictures = (r: ReactTestRenderer) => r.root.findAll(n => n.type === 'img').map(n => n.props);
check('the menu and the profile show the learner as the same animal, unread by screen readers', () => {
  profile = LEARNER;
  for (const r of [drawer(), profileScreen()])
    assert.deepEqual(pictures(r).map(p => [p.source.uri, p['aria-hidden']]), [['assets/Profile', true]]);
});
check('a teacher keeps their own picture, in the menu and on their page, in both designs', () => {
  profile = TEACHER;
  for (const corporate of [false, true]) {
    state.isCorporate = corporate;
    const [menuPicture, ...more] = pictures(drawer());
    assert.deepEqual([menuPicture.source.uri, menuPicture.style, more.length], ['assets_edtech/SampleProfile', undefined, 0]);
    const card = render(h(require('../TeacherProfileCard').default));
    assert.deepEqual(pictures(card).map(p => p.source.uri), ['assets_edtech/SampleProfile']);
  }
  state.isCorporate = false;
});

check('corporate keeps its picture for a learner too, who never opens this menu but has it on the page', () => {
  profile = LEARNER;
  state.isCorporate = true;
  assert.deepEqual(pictures(drawer()).map(p => p.source.uri), ['assets_edtech/SampleProfile']);
  state.isCorporate = false;
});

check('profile with no names: nothing "undefined", each row says there is no answer', () => {
  profile = { schooluserrole: 4 };
  const r = profileScreen();
  assert.ok(!everything(r).includes('undefined'));
  assert.ok(stops(r).includes('screen.profile.firstNameLabel, screen.profile.n/a'));
  assert.ok(stops(r).includes('screen.profile.lastNameLabel, screen.profile.n/a'));
});

const LONG = 'សុខសប្បាយរីករាយជានិច្ចកាលយូរអង្វែងណាស់';
check('profile with a long Khmer name: one stop per row and no line limit', () => {
  profile = { ...LEARNER, studentfirstname: LONG };
  const r = profileScreen();
  assert.ok(stops(r).includes(`screen.profile.firstNameLabel, ${LONG}`));
  assert.equal(r.root.findAll(n => n.props.numberOfLines !== undefined).length, 0);
});

check('profile: the two group titles are headings; a phone stacks, a tablet sits side by side', () => {
  profile = LEARNER;
  const shape = () => {
    const r = profileScreen();
    const headings = r.root.findAll(n => typeof n.type === 'string' && n.props.role === 'heading').map(n => n.children[0]);
    assert.deepEqual(headings, ['screen.profile.personalDetailTitle', 'screen.profile.contactDetailTitle']);
    const columns = r.root.findAll(n => n.props.style?.gap !== undefined && n.props.style?.padding !== undefined && n.props.style?.alignSelf === 'stretch');
    const card = r.root.findAll(n => typeof n.type !== 'string' && n.props.accessible && n.props.style?.maxWidth === '100%');
    return [columns[0].props.style.flexDirection, card[0].props.style.width];
  };
  assert.deepEqual(shape(), ['column', '100%']);
  width = 1280;
  assert.deepEqual(shape(), ['row', 280]);
  width = 390;
});

/** Every style object drawn. */
const styles = (r: ReactTestRenderer) =>
  r.root.findAll(n => typeof n.type !== 'string' && n.props.style && !Array.isArray(n.props.style)).map(n => n.props.style);

for (const type of ['inform', 'prompt'] as const) {
  check(`${type} dialog: 90% wide, at most 528, no minimum wider than a phone`, () => {
    const ref: { current: any } = { current: null };
    const r = render(h(require('../GenericModal').default, { ref, type }));
    act(() => ref.current.show('message'));
    const all = styles(r);
    assert.ok(all.some(s => s.width === '90%' && s.maxWidth === 528));
    all.forEach(s => assert.ok(!(s.minWidth > 320), `minWidth ${s.minWidth}`));
    if (type === 'prompt') assert.ok(all.some(s => s.flexWrap === 'wrap'), 'the buttons can wrap');
  });
}

check('result popup: 90% wide, no minimum, and it follows a language change', () => {
  const ResultPopUp = require('../../screens/Practice/Components/ResultPopUp').default;
  lang = 'en';
  const r = render(h(ResultPopUp, { isCorrect: false }));
  const card = styles(r).find(s => s.maxWidth === 500)!;
  assert.equal(card.width, '90%');
  assert.equal(card.minWidth, undefined);
  lang = 'km';
  act(() => r.update(h(ResultPopUp, { isCorrect: false })));
  const shown = everything(r);
  assert.ok(shown.includes('km:screen.practice.incorrectTitle'));
  assert.ok(shown.includes('km:screen.practice.incorrectButton'));
  lang = 'en';
});

done();
