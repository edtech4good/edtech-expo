/**
 * The kids cards, rendered (ProgressCard, DashboardCard) with the kids theme
 * and the real useFont and useTypeRole, plus the column count each kids list
 * asks for, also on a phone that has been turned sideways.
 *
 * Plain script run by `tsx` (package.json `test:kidsfoundations`). Exits
 * non-zero on the first failure.
 */
import { act, check, done, h, render, assert, THEME, RN, state, extra, services, Pass } from '../ui/__tests__/a11yHarness';
import type { ReactTestRenderer } from '../ui/__tests__/a11yHarness';
import kidsTokens from '../../themes/tokens/kids';
import { kidsGrid } from '../kidsGrid';

let width = 390;
let height = 800;
/** The physical screen: under 600 on its short side is a phone. */
let screen = { width: 390, height: 844 };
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
  ProgressCardColors: kidsTokens.colors.cards.map(c => ({ background: c.light, primary: c.highlight })),
  DashboardCardColors: kidsTokens.colors.cards.map(c => ({ background: c.light, foreground: c.primary, primary: c.highlight, image: 1 })),
  ModulePictures: [1],
  LessonPictures: [1],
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
      get: (t, k) => {
        if (k === 'useWindowDimensions') return () => ({ width, height });
        if (k === 'Dimensions') return { get: () => screen };
        return t[k];
      },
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

const useKidsGrid = require('../useKidsGrid').default;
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
  render(h(ProgressCard, { themeIndex: 0, image: 1, title: 'Shapes around us.', description: 'Circles and squares។', ...props }));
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
  assert.notEqual(kidsTokens.colors.cards[1].highlight, kidsTokens.colors.primary);
  const r = progressCard({ themeIndex: 1, progress: 40 });
  assert.equal(hex(textStyle(r, 'screen.level.progressLabel 40%').color), kidsTokens.colors.onSurface);
  const track = flat(byTestId(r, 'progress-card-track')[0].props.style);
  assert.equal(hex(track.backgroundColor), kidsTokens.colors.surface);
  assert.equal(hex(track.borderTopColor), kidsTokens.colors[kidsTokens.progressBar.outline]);
  assert.equal(track.borderTopWidth, `${kidsTokens.progressBar.outlineWidth}px`);
  assert.equal(track.height, `${kidsTokens.progressBar.height}px`);
  assert.equal(hex(flat(byTestId(r, 'progress-card-bar')[0].props.style).backgroundColor), kidsTokens.colors.cards[1].highlight);
});
check('progress card: the progress line is semi-bold', () => {
  assert.equal(textStyle(progressCard({ progress: 40 }), 'screen.level.progressLabel 40%').fontFamily, 'PoppinsSemiBold');
});
check('progress card: it has no height or alignment of its own, so it stretches to its row', () => {
  const style = flat(button(progressCard()).props.style);
  assert.equal(style.height, undefined);
  assert.equal(style.alignSelf, undefined);
});
const pictureWidth = (r: ReactTestRenderer) =>
  flat(r.root.findAll(n => typeof n.type === 'function' && 'source' in n.props)[0].props.style).width;
check('progress card: the picture is 110 on a card 399 wide and 145 on one 400 wide', () => {
  for (const [w, card, picture] of [[431, 399, 110], [432, 400, 145]]) {
    width = w;
    const r = progressCard();
    assert.equal(flat(button(r).props.style).width, card);
    assert.equal(pictureWidth(r), picture);
  }
  width = 390;
});
check('progress card: padding of 12 below a 768 window and 16 from it', () => {
  for (const [w, padding] of [[767, 12], [768, 16]]) {
    width = w;
    const r = progressCard();
    assert.equal(flat(button(r).props.style).paddingLeft, padding, `the card at ${w}`);
    const column = r.root.findAll(n => typeof n.type !== 'string' && flat(n.props.style).flex === 1 && 'padding' in flat(n.props.style));
    assert.equal(flat(column[0].props.style).padding, padding, `the text at ${w}`);
  }
  width = 390;
});
check('progress card: a minimum height, the grid\'s width, and the large picture only on a card 400 wide', () => {
  // [window, picture]: the card is 328, 468 (one column), 360 (two), 378 and 405 (three).
  for (const [w, picture] of [[360, 110], [500, 145], [768, 110], [1200, 110], [1280, 145]]) {
    width = w;
    const r = progressCard({ progress: 40 });
    const style = flat(button(r).props.style);
    assert.equal(style.width, kidsGrid('progress', w).cardWidth);
    assert.equal(style.minHeight, 176);
    assert.equal(style.height, undefined);
    const image = r.root.findAll(n => typeof n.type === 'function' && 'source' in n.props)[0];
    assert.equal(flat(image.props.style).width, picture, `picture at ${w}`);
    assert.equal(image.props['aria-hidden'], true, 'the picture is decorative');
  }
  width = 390;
});
const DESCRIPTION = 'រូបរង្វង់ និងការ៉េ';
/** The host nodes drawn under the card's button that hold one string. */
const lines = (r: ReactTestRenderer) =>
  r.root.findAll(n => typeof n.type === 'string' && n.children.length === 1 && typeof n.children[0] === 'string');
/** The number of lines a Text is limited to, read off the element that was given the text. */
const lineLimit = (r: ReactTestRenderer, text: string) => {
  const nodes = r.root.findAll(n => typeof n.type !== 'string' && n.props.children === text && 'style' in n.props);
  assert.ok(nodes.length > 0, `a Text showing "${text}"`);
  return nodes[0].props.numberOfLines;
};
check('progress card: descriptionLanguage picks the Khmer font and leading for the description', () => {
  state.language = 'en';
  const km = textStyle(progressCard({ description: DESCRIPTION, descriptionLanguage: 'km' }), DESCRIPTION);
  assert.equal(km.fontFamily, 'NotoSansKhmerRegular');
  assert.equal(km.lineHeight, '28px');
  assert.equal(textStyle(progressCard({ description: DESCRIPTION }), DESCRIPTION).fontFamily, 'PoppinsRegular');
});
check('progress card: the name has no line limit, so it is never cut', () => {
  for (const w of [360, 768, 1280]) {
    width = w;
    assert.equal(lineLimit(progressCard(), 'Shapes around us.'), undefined, `at ${w}`);
  }
  width = 390;
});
check('progress card: the description takes 2 lines, 4px under the name', () => {
  const r = progressCard();
  assert.equal(lineLimit(r, 'Circles and squares។'), 2);
  assert.equal(textStyle(r, 'Circles and squares។').marginTop, '4px');
});
check('progress card: an empty description is left out', () => {
  const r = progressCard({ description: '' });
  assert.deepEqual(lines(r).map(n => n.children[0]), ['Shapes around us.']);
  assert.equal(r.root.findAll(n => typeof n.type !== 'string' && n.props.numberOfLines === 2).length, 0);
});
check('progress card: the title is ink, the description muted', () => {
  const r = progressCard();
  assert.equal(hex(textStyle(r, 'Shapes around us.').color), kidsTokens.colors.onSurface);
  assert.equal(hex(textStyle(r, 'Circles and squares។').color), kidsTokens.colors.onSurfaceVariant);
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
check('dashboard card: the wavy edge is given its height, in the proportion of the drawing', () => {
  // Native draws an SVG that has a width and a viewBox but no height with no height.
  const svg = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../assets_edtech/icons/bush.svg'), 'utf8');
  const [, , , boxWidth, boxHeight] = /viewBox="(\S+) (\S+) (\S+) (\S+)"/.exec(svg)!.map(Number);
  assert.equal(/<svg[^>]*\sheight=/.test(svg), false, 'the file itself still has no height');
  for (const w of [360, 390, 1280]) {
    width = w;
    const edge = dashboardCard().root.findAll(n => n.type === Picture)[0].props;
    assert.ok(edge.width > 0, `a width at ${w}`);
    assert.equal(edge.height, (edge.width * boxHeight) / boxWidth, `at ${w}`);
  }
  width = 390;
});
check('dashboard card: a minimum height (280 on a phone, 340 from 768) that stretches with its row', () => {
  for (const [w, minimum] of [[390, 280], [767, 280], [768, 340], [1280, 340]]) {
    width = w;
    const style = flat(button(dashboardCard()).props.style);
    assert.equal(style.minHeight, minimum, `at ${w}`);
    assert.equal(style.height, undefined);
    assert.equal(style.alignSelf, undefined);
    assert.equal(style.width, kidsGrid('dashboard', w).cardWidth);
  }
  width = 390;
});
check('dashboard card: title and description follow the type scale, and the description keeps room for 2 lines', () => {
  for (const [w, title, leading, body, room] of [[390, '20px', '28px', '16px', '48px'], [1280, '24px', '32px', '18px', '56px']] as const) {
    width = w;
    const r = dashboardCard();
    assert.equal(textStyle(r, 'Numbers').fontSize, title);
    assert.equal(textStyle(r, 'Numbers').lineHeight, leading);
    const description = textStyle(r, 'Counting to ten.');
    assert.equal(description.fontSize, body);
    assert.equal(description.minHeight, room);
    assert.equal(description.height, undefined);
  }
  width = 390;
});
check('dashboard card: descriptionLanguage picks the Khmer font and leading, at both sizes', () => {
  state.language = 'en';
  for (const [w, leading] of [[390, '28px'], [1280, '32px']] as const) {
    width = w;
    const style = textStyle(dashboardCard({ description: DESCRIPTION, descriptionLanguage: 'km' }), DESCRIPTION);
    assert.equal(style.fontFamily, 'NotoSansKhmerRegular');
    assert.equal(style.lineHeight, leading);
  }
  width = 390;
});
check('dashboard card: the name has no line limit, so it is never cut', () => {
  for (const w of [360, 768, 1280]) {
    width = w;
    assert.equal(lineLimit(dashboardCard(), 'Numbers'), undefined, `at ${w}`);
  }
  width = 390;
});
check('dashboard card: the description takes 2 lines, 4px under the name', () => {
  for (const w of [390, 768]) {
    width = w;
    const r = dashboardCard();
    assert.equal(lineLimit(r, 'Counting to ten.'), 2);
    assert.equal(textStyle(r, 'Counting to ten.').marginTop, '4px');
  }
  width = 390;
});
check('dashboard card: the title and description are ink, and the pictures are hidden', () => {
  const r = dashboardCard();
  assert.equal(hex(textStyle(r, 'Numbers').color), kidsTokens.colors.onSurface);
  assert.equal(hex(textStyle(r, 'Counting to ten.').color), kidsTokens.colors.onSurface);
  const bush = r.root.findAll(n => n.type === Picture)[0];
  let node: typeof bush | null = bush;
  while (node && node.props['aria-hidden'] !== true) node = node.parent;
  assert.ok(node, 'the bush is inside a hidden node');
  const image = r.root.findAll(n => typeof n.type === 'function' && 'source' in n.props)[0];
  assert.equal(image.props['aria-hidden'], true);
});

const luminance = (color: string) => {
  const [r, g, b] = [1, 3, 5]
    .map(i => parseInt(color.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
check('dashboard card: progress shows the line and a bar in the card\'s strong colour, under the description', () => {
  const r = dashboardCard({ themeIndex: 1, progress: 40 });
  textStyle(r, 'screen.level.progressLabel 40%');
  const bar = flat(byTestId(r, 'dashboard-card-bar')[0].props.style);
  assert.equal(bar.width, '40%');
  assert.equal(hex(bar.backgroundColor), kidsTokens.colors.cards[1].highlight);
  const drawn = lines(r).map(n => n.children[0]);
  assert.deepEqual(drawn, ['Numbers', 'Counting to ten.', 'screen.level.progressLabel 40%']);
  assert.equal(button(r).props.accessibilityLabel, 'Numbers, Counting to ten, screen.level.progressLabel 40%');
});
check('dashboard card: 137.4 shows 100, -3 shows 0, 42.5 shows 43', () => {
  for (const [given, shown] of [[137.4, 100], [-3, 0], [42.5, 43]]) {
    const r = dashboardCard({ progress: given });
    textStyle(r, `screen.level.progressLabel ${shown}%`);
    assert.equal(flat(byTestId(r, 'dashboard-card-bar')[0].props.style).width, `${shown}%`);
  }
});
check('dashboard card: no progress means no line and no bar', () => {
  const r = dashboardCard();
  assert.equal(byTestId(r, 'dashboard-card-track').length, 0);
  assert.equal(button(r).props.accessibilityLabel, 'Numbers, Counting to ten');
});
check('dashboard card: the bar\'s edge reaches 3:1, and its text 4.5:1, on every tint and panel', () => {
  const r = dashboardCard({ progress: 40 });
  const track = flat(byTestId(r, 'dashboard-card-track')[0].props.style);
  assert.equal(track.borderTopWidth, '1px');
  assert.equal(hex(track.backgroundColor), kidsTokens.colors.surface);
  const edge = hex(track.borderTopColor);
  const ink = hex(textStyle(r, 'screen.level.progressLabel 40%').color);
  for (const card of kidsTokens.colors.cards) {
    for (const behind of [card.light, card.primary]) {
      assert.ok(contrast(edge, behind) >= 3, `edge ${edge} on ${behind}`);
      assert.ok(contrast(ink, behind) >= 4.5, `text ${ink} on ${behind}`);
    }
  }
});

check('progress card: the track\'s size and edge are the progress bar\'s, whatever the theme says', () => {
  const own = THEME.progressBar;
  THEME.progressBar = { ...own, height: 11, outlineWidth: 2 };
  try {
    const track = flat(byTestId(progressCard({ progress: 40 }), 'progress-card-track')[0].props.style);
    assert.equal(track.height, '11px');
    assert.equal(track.borderTopWidth, '2px');
  } finally {
    THEME.progressBar = own;
  }
});
check('dashboard card: progress sits at the foot of the card, 12px or more under the description', () => {
  const r = dashboardCard({ progress: 40 });
  let node = byTestId(r, 'dashboard-card-track')[0].parent;
  while (node && !(typeof node.type === 'string' && flat(node.props.style).marginTop !== undefined)) node = node.parent;
  const style = flat(node!.props.style);
  assert.equal(style.marginTop, 'auto');
  assert.equal(style.paddingTop, '12px');
});

check('dashboard card: the track\'s height, edge and rounding are the theme\'s, whatever they are', () => {
  const own = { progressBar: THEME.progressBar, radii: THEME.radii };
  THEME.progressBar = { ...own.progressBar, height: 11, outlineWidth: 2, outline: 'successText' };
  THEME.radii = { ...own.radii, pill: 13 };
  try {
    const track = flat(byTestId(dashboardCard({ progress: 40 }), 'dashboard-card-track')[0].props.style);
    assert.equal(track.height, '11px');
    assert.equal(track.borderTopWidth, '2px');
    assert.equal(hex(track.borderTopColor), kidsTokens.colors.successText);
    assert.equal(track.borderTopLeftRadius, '13px');
  } finally {
    Object.assign(THEME, own);
  }
});

// ------------------------------------------------------------ the grid on a turned phone
const UPRIGHT = [390, 844] as const;
const SIDEWAYS = [844, 390] as const;
/** Renders under `os` with the window given, on a screen of that size unless one is given, then restores. */
function onPhone<T>(os: string, size: readonly [number, number], fn: () => T, display = size): T {
  state.os = os;
  [width, height] = size;
  screen = { width: display[0], height: display[1] };
  try {
    return fn();
  } finally {
    state.os = 'web';
    width = 390;
    height = 800;
    screen = { width: 390, height: 844 };
  }
}
const gridAt = (os: string, size: readonly [number, number], kind: 'progress' | 'dashboard', display = size) =>
  onPhone(
    os,
    size,
    () => {
      let seen: any;
      const Probe = () => {
        seen = useKidsGrid(kind);
        return null;
      };
      render(h(Probe));
      return seen;
    },
    display,
  );
check('the grid hook: a native phone has the same columns upright and sideways', () => {
  for (const kind of ['progress', 'dashboard'] as const) {
    const upright = gridAt('android', UPRIGHT, kind);
    const sideways = gridAt('android', SIDEWAYS, kind);
    assert.deepEqual(sideways, upright);
    assert.deepEqual(upright, { ...kidsGrid(kind, 390), layoutWidth: 390 });
  }
});
check('the grid hook: the web goes by the width, and so does a native tablet', () => {
  for (const kind of ['progress', 'dashboard'] as const) {
    assert.deepEqual(gridAt('web', SIDEWAYS, kind), { ...kidsGrid(kind, 844), layoutWidth: 844 });
    assert.notEqual(gridAt('web', SIDEWAYS, kind).columns, gridAt('web', UPRIGHT, kind).columns);
    assert.equal(gridAt('android', [800, 1280], kind).layoutWidth, 800);
    assert.equal(gridAt('android', [1280, 800], kind).layoutWidth, 1280);
  }
});
check('the grid hook: a phone in split screen keeps its width, however short the window', () => {
  for (const kind of ['progress', 'dashboard'] as const) {
    // A 360x640 phone sharing its screen with another app.
    assert.deepEqual(gridAt('android', [360, 279], kind, [360, 640]), { ...kidsGrid(kind, 360), layoutWidth: 360 });
    // Turned: beside another app, then across the whole screen.
    assert.equal(gridAt('android', [300, 390], kind, [844, 390]).layoutWidth, 300);
    assert.equal(gridAt('android', [844, 200], kind, [844, 390]).layoutWidth, 390);
  }
});
check('the cards on a turned phone keep their upright size', () => {
  for (const card of [progressCard, dashboardCard]) {
    const style = () => flat(button(card()).props.style);
    const upright = onPhone('android', UPRIGHT, style);
    const sideways = onPhone('android', SIDEWAYS, style);
    assert.deepEqual(sideways, upright);
  }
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
// FlatList throws if `numColumns` changes under it, so each list needs a `key`
// that changes with the count.
for (const [name, upright, wide] of [
  ['SubjectSelection', 2, 5],
  ['CourseSelection', 2, 5],
  ['UnitSelection', 1, 3],
  ['LevelSelection', 1, 3],
] as const) {
  check(`${name}: the list survives a change of column count`, () => {
    const Screen = require(`../../screens/${name}/${name}Screen`).default;
    const r = render(h(Screen));
    const columns = () => r.root.findAll(n => typeof n.props.numColumns === 'number')[0].props.numColumns;
    assert.equal(columns(), upright);
    for (const [w, expected] of [[1280, wide], [390, upright]]) {
      width = w;
      act(() => r.update(h(Screen)));
      assert.equal(columns(), expected, `at ${w}`);
    }
  });
}
check('lists on a turned native phone ask for the same columns as upright', () => {
  for (const [path, columns] of [
    ['../../screens/SubjectSelection/SubjectSelectionScreen', 2],
    ['../../screens/CourseSelection/CourseSelectionScreen', 2],
    ['../../screens/UnitSelection/UnitSelectionScreen', 1],
    ['../../screens/LevelSelection/LevelSelectionScreen', 1],
  ] as const) {
    assert.equal(onPhone('android', SIDEWAYS, () => columnsOf(path)), columns, path);
  }
});

done();
