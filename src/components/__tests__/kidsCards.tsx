/**
 * The kids cards, rendered (ProgressCard, DashboardCard) with the kids theme
 * and the real useFont and useTypeRole, plus the column count each kids list
 * asks for.
 *
 * Plain script run by `tsx` (package.json `test:kidsfoundations`). Exits
 * non-zero on the first failure.
 */
import { check, done, h, render, assert, THEME, RN, state, extra, services, Pass } from '../ui/__tests__/a11yHarness';
import type { ReactTestRenderer } from '../ui/__tests__/a11yHarness';
import kidsTokens from '../../themes/tokens/kids';
import { kidsGrid } from '../kidsGrid';

let width = 390;
Object.assign(THEME, kidsTokens, {
  breakpoints: { DEFAULT_MIN_WIDTH: 768, SIDEBAR_MIN_WIDTH: 1280 },
  layouts: { ...THEME.layouts, tiny: 4, small: 8, medium: 12, large: 16, xlarge: 24 },
  fontSizes: { ...THEME.fontSizes, h4: 28, h6: 20 },
  lineHeights: { h4: 40, h6: 24 },
});
const Picture = () => null;
extra['@/redux/slices'] = {
  __esModule: true,
  getSelectedLanguage: (s: { setting: { language: string } }) => s.setting.language,
  getSelectedTheme: () => 'kids',
  getSelectedUnit: () => ({ levelid: 'L1' }),
  getSelectedCourse: () => ({ gradeid: 'G1' }),
  getSelectedSubject: () => ({ curriculumid: 'C1' }),
};
extra['@/constants'] = {
  __esModule: true,
  familyWeights: {
    Poppins: { normal: 'Regular', semi: 'SemiBold', bold: 'Bold' },
    NotoSansKhmer: { normal: 'Regular', semi: 'SemiBold', bold: 'Bold' },
  },
  ProgressCardColors: kidsTokens.colors.cards.map(c => ({ background: c.light, primary: c.highlight, image: 1 })),
  DashboardCardColors: kidsTokens.colors.cards.map(c => ({ background: c.light, foreground: c.primary, primary: c.highlight, image: 1 })),
  UnitCardColors: [{}],
};
extra['@/assets_edtech'] = { __esModule: true, Icons: { Bush: Picture } };

// The harness fixes the window at 390; these cards are tried at several.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const Module = require('node:module');
const load = Module._load;
Module._load = function (request: string, ...rest: unknown[]) {
  const loaded = load.call(this, request, ...rest);
  if (request === 'react-native')
    return new Proxy(loaded, {
      get: (t, k) => (k === 'useWindowDimensions' ? () => ({ width, height: 800 }) : t[k]),
    });
  return loaded;
};

Object.assign(services, {
  useFont: require('../../services/hooks/useFont').default,
  useTypeRole: require('../../services/hooks/useTypeRole').default,
  useSubject: () => ({ fetch: () => undefined, subjects: [{}], selectSubject: async () => undefined }),
  useCourse: () => ({ fetch: () => undefined, clear: () => undefined, courses: [{}], selectCourse: async () => undefined }),
  useUnit: () => ({ fetch: () => undefined, clear: () => undefined, units: [{}], selectUnit: async () => undefined }),
});

const ProgressCard = require('../ProgressCard').default;
const DashboardCard = require('../DashboardCard').default;

const flat = (style: unknown): Record<string, any> =>
  Array.isArray(style) ? Object.assign({}, ...style.map(flat)) : ((style as object) ?? {});
const hex = (c: string): string => {
  const m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c);
  return m ? '#' + [m[1], m[2], m[3]].map(v => Number(v).toString(16).padStart(2, '0')).join('').toUpperCase() : c.toUpperCase();
};
/** The Pressable element: the deepest composite that takes the press. */
const button = (r: ReactTestRenderer) =>
  r.root.findAll(n => typeof n.type !== 'string' && n.props.accessibilityRole === 'button').slice(-1)[0];
const textStyle = (r: ReactTestRenderer, text: string) => {
  const nodes = r.root.findAll(n => typeof n.type === 'string' && n.children.length === 1 && n.children[0] === text);
  assert.equal(nodes.length, 1, `one node showing "${text}"`);
  return flat(nodes[0].props.style);
};
const byTestId = (r: ReactTestRenderer, id: string) =>
  r.root.findAll(n => typeof n.type === 'string' && n.props['data-testid'] === id);

const progressCard = (props: Record<string, unknown> = {}) =>
  render(h(ProgressCard, { themeIndex: 0, title: 'Shapes around us.', description: 'Circles and squares។', ...props }));
const dashboardCard = (props: Record<string, unknown> = {}) =>
  render(h(DashboardCard, { themeIndex: 3, title: 'Numbers', description: 'Counting to ten.', ...props }));

const KHMER_TITLE = 'រាប់លេខ';

// ------------------------------------------------------------ ProgressCard
check('progress card: a Khmer title in an English interface is set in the Khmer font', () => {
  state.language = 'en';
  const r = progressCard({ title: KHMER_TITLE, titleLanguage: 'km', progress: 40 });
  assert.equal(textStyle(r, KHMER_TITLE).fontFamily, 'NotoSansKhmerBold');
  // Khmer line height comes with it.
  assert.equal(textStyle(r, KHMER_TITLE).lineHeight, '34px');
  assert.equal(textStyle(progressCard({ progress: 40 }), 'Shapes around us.').fontFamily, 'PoppinsBold');
});
check('progress card: 137.4 shows 100, -3 shows 0, 42.5 shows 43, and the bar matches', () => {
  for (const [given, shown] of [[137.4, 100], [-3, 0], [42.5, 43]]) {
    const r = progressCard({ progress: given });
    textStyle(r, `screen.level.progressLabel ${shown}%`);
    assert.equal(flat(byTestId(r, 'progress-card-bar')[0].props.style).width, `${shown}%`);
  }
});
check('progress card: the label is one sentence of title, description and progress, on a button', () => {
  const r = progressCard({ progress: 40 });
  assert.equal(button(r).props.accessibilityLabel, 'Shapes around us, Circles and squares, screen.level.progressLabel 40%');
});
check('progress card: no progress means no line and no bar', () => {
  const r = progressCard();
  assert.equal(button(r).props.accessibilityLabel, 'Shapes around us, Circles and squares');
  assert.equal(byTestId(r, 'progress-card-bar').length, 0);
  assert.equal(byTestId(r, 'progress-card-track').length, 0);
  assert.equal(r.root.findAll(n => typeof n.type === 'string' && n.children.some(c => typeof c === 'string' && c.includes('%'))).length, 0);
});
check('progress card: a given label, progress line, hint and test id are used', () => {
  const r = progressCard({ progress: 20, progressLabel: '1 of 4', accessibilityHint: 'Opens it', testID: 'unit-1' });
  textStyle(r, '1 of 4');
  assert.equal(button(r).props.accessibilityHint, 'Opens it');
  assert.equal(button(r).props.testID, 'unit-1');
  assert.equal(button(progressCard({ accessibilityLabel: 'Mine' })).props.accessibilityLabel, 'Mine');
});
check('progress card: the progress line is ink; the bar is the card colour on an edged white track', () => {
  const r = progressCard({ progress: 40 });
  assert.equal(hex(textStyle(r, 'screen.level.progressLabel 40%').color), kidsTokens.colors.onSurface);
  const track = flat(byTestId(r, 'progress-card-track')[0].props.style);
  assert.equal(hex(track.backgroundColor), kidsTokens.colors.surface);
  assert.equal(hex(track.borderTopColor), kidsTokens.colors.divider);
  assert.equal(track.borderTopWidth, '1px');
  assert.equal(hex(flat(byTestId(r, 'progress-card-bar')[0].props.style).backgroundColor), kidsTokens.colors.cards[0].highlight);
});
check('progress card: a minimum height, the grid\'s width, and a smaller picture on phones', () => {
  for (const [w, picture] of [[360, 110], [1280, 145]]) {
    width = w;
    const r = progressCard({ progress: 40 });
    const style = flat(button(r).props.style);
    assert.equal(style.width, kidsGrid('progress', w).cardWidth);
    assert.equal(style.minHeight, 176);
    assert.equal(style.height, undefined);
    const image = r.root.findAll(n => n.type === RN.Image || (typeof n.type === 'function' && 'source' in n.props))[0];
    assert.equal(flat(image.props.style).width, picture);
    assert.equal(image.props['aria-hidden'], true, 'the picture is decorative');
  }
  width = 390;
});

// ------------------------------------------------------------ DashboardCard
check('dashboard card: a Khmer title in an English interface is set in the Khmer font, at both sizes', () => {
  state.language = 'en';
  for (const w of [390, 1280]) {
    width = w;
    const r = dashboardCard({ title: KHMER_TITLE, titleLanguage: 'km' });
    assert.equal(textStyle(r, KHMER_TITLE).fontFamily, 'NotoSansKhmerBold');
  }
  width = 390;
});
check('dashboard card: one button, one sentence; language and hint props reach it', () => {
  const r = dashboardCard({ accessibilityHint: 'Opens it', testID: 'subject-1' });
  assert.equal(button(r).props.accessibilityLabel, 'Numbers, Counting to ten');
  assert.equal(button(r).props.accessibilityHint, 'Opens it');
  assert.equal(button(r).props.testID, 'subject-1');
  assert.equal(button(dashboardCard({ accessibilityLabel: 'Mine' })).props.accessibilityLabel, 'Mine');
});
check('dashboard card: on a phone it grows from 280 and stretches with its row; from 768 it is 340', () => {
  width = 390;
  let style = flat(button(dashboardCard()).props.style);
  assert.equal(style.minHeight, 280);
  assert.equal(style.height, undefined);
  assert.equal(style.alignSelf, undefined);
  assert.equal(style.width, kidsGrid('dashboard', 390).cardWidth);
  width = 768;
  style = flat(button(dashboardCard()).props.style);
  assert.equal(style.height, 340);
  assert.equal(style.alignSelf, 'flex-start');
  width = 390;
});
check('dashboard card: the title is the cardTitle size on a phone and today\'s size from 768', () => {
  width = 390;
  assert.equal(textStyle(dashboardCard(), 'Numbers').fontSize, '20px');
  width = 1280;
  assert.equal(textStyle(dashboardCard(), 'Numbers').fontSize, '28px');
  width = 390;
});
check('dashboard card: the description is ink, and the pictures are hidden', () => {
  const r = dashboardCard();
  assert.equal(hex(textStyle(r, 'Counting to ten.').color), kidsTokens.colors.onSurface);
  const bush = r.root.findAll(n => n.type === Picture)[0];
  let node: typeof bush | null = bush;
  while (node && node.props['aria-hidden'] !== true) node = node.parent;
  assert.ok(node, 'the bush is inside a hidden node');
  const image = r.root.findAll(n => typeof n.type === 'function' && 'source' in n.props)[0];
  assert.equal(image.props['aria-hidden'], true);
});

// ------------------------------------------------------------ the lists
state.isCorporate = false;
extra['@/components'] = new Proxy(
  { __esModule: true, SizedBox: { Large: () => null }, LayoutScrollView: Pass, DefaultBackgroundImage: () => null, DashboardCard: () => null, ProgressCard: () => null } as Record<string, unknown>,
  { get: (target, name: string) => (name in target ? target[name] : Pass) },
);
const columnsOf = (path: string) => {
  const r = render(h(require(path).default));
  return r.root.findAll(n => typeof n.props.numColumns === 'number')[0].props.numColumns;
};
check('lists on a 390 phone: subjects and courses ask for 2 columns, modules and lessons for 1', () => {
  assert.equal(columnsOf('../../screens/SubjectSelection/SubjectSelectionScreen'), 2);
  assert.equal(columnsOf('../../screens/CourseSelection/CourseSelectionScreen'), 2);
  assert.equal(columnsOf('../../screens/UnitSelection/UnitSelectionScreen'), 1);
  assert.equal(columnsOf('../../screens/LevelSelection/LevelSelectionScreen'), 1);
});

done();
