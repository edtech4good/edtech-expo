/**
 * Text fields have a spoken name (A-3, re-check F-16 and lead 5).
 *
 *  1. The input carries its visible label as its accessibilityLabel, so the
 *     name survives once the learner types; the label Text beside it is hidden
 *     so it is not read twice.
 *  2. The password eye toggle's name is "Show password" / "Hide password" in the
 *     interface language (English and Khmer from the locale files).
 *  3. The Home search field is named (it has a placeholder and no label).
 *  4. The question's attached-audio button has its own name, distinct from the
 *     Listen pill's.
 *  5. In Khmer with larger system text the input is tall enough for the font.
 *
 * Renders the REAL AppTextField and screens (see a11yHarness.ts). react-native-web
 * draws accessibilityLabel as aria-label.
 *
 * Plain script run by `tsx` (package.json `test:textfields`). Exits non-zero on
 * the first failure.
 */
import { act, assert, check, done, extra, h, render, state } from './a11yHarness';
import type { ReactTestInstance, ReactTestRenderer } from './a11yHarness';
import en from '../../../locales/en.json';
import km from '../../../locales/km.json';

// react-native-web's TextInput looks at document.activeElement in an effect; there is no DOM here.
(globalThis as any).document ??= { activeElement: null };

type Tree = { [k: string]: string | Tree };
const lookup = (tree: Tree, key: string): string =>
  key.split('.').reduce<any>((node, part) => node?.[part], tree) ?? key;
// The real strings, in the interface language the test sets.
extra['react-i18next'] = {
  __esModule: true,
  useTranslation: () => ({ t: (key: string) => lookup((state.language === 'km' ? km : en) as Tree, key) }),
};
extra['react-native-svg'] = {
  __esModule: true,
  default: (p: any) => h('svg', p),
  Circle: (p: any) => h('circle', p),
  Path: (p: any) => h('path', p),
  Line: (p: any) => h('line', p),
  Rect: (p: any) => h('rect', p),
};
extra['@/redux/slices'] = {
  __esModule: true,
  getSelectedLanguage: (s: { setting: { language: string } }) => s.setting.language,
};

const AppTextField = () => require('../AppTextField').default;
const inputs = (r: ReactTestRenderer) => r.root.findAll(n => n.type === 'input');
const ariaLabel = (n: ReactTestInstance) => n.props['aria-label'];

for (const language of ['en', 'km']) {
  const strings = language === 'en' ? en : km;
  const field = (props: Record<string, unknown>) => {
    state.language = language;
    return render(h(AppTextField(), { value: '', onChangeText: () => undefined, ...props }));
  };

  check(`${language}: the input is named by its visible label, also when it holds text`, () => {
    const empty = field({ label: 'Username label' });
    assert.equal(ariaLabel(inputs(empty)[0]), 'Username label');
    const typed = field({ label: 'Username label', value: 'ann.lee' });
    assert.equal(ariaLabel(inputs(typed)[0]), 'Username label');
  });

  check(`${language}: the visible label text is hidden from screen readers (not read twice)`, () => {
    const r = field({ label: 'Username label' });
    const text = r.root.findAll(n => typeof n.type === 'string' && n.children.length === 1 && n.children[0] === 'Username label');
    assert.equal(text.length, 1);
    assert.equal(text[0].props['aria-hidden'], true);
  });

  check(`${language}: a field with no label and no name has none to hide (nothing is invented)`, () => {
    const r = field({});
    assert.equal(ariaLabel(inputs(r)[0]), undefined);
  });

  check(`${language}: the password toggle says Show, then Hide, in the interface language`, () => {
    const r = field({ label: 'Password label', secureTextEntry: true });
    const { showPassword, hidePassword } = (strings.kit as any).textField;
    // The host node a screen reader reads, found by the name it is given.
    const named = (name: string) => r.root.findAll(n => typeof n.type === 'string' && n.props['aria-label'] === name);
    assert.equal(named(showPassword).length, 1, 'the toggle says Show first');
    assert.equal(named(hidePassword).length, 0);
    const press = r.root.findAll(n => typeof n.props.onPress === 'function' && n.props.accessibilityLabel === showPassword);
    assert.ok(press.length > 0, 'the toggle can be pressed');
    act(() => press[0].props.onPress());
    assert.equal(named(hidePassword).length, 1, 'then Hide');
    assert.equal(named(showPassword).length, 0);
  });
}

check('with larger system text a Khmer input is at least the font\'s line tall; otherwise it is as it was', () => {
  state.os = 'android';
  /** The input's own style, taken through one change of the text size after another. */
  const heights = (language: string, variant: string) => {
    state.language = language;
    state.window = { width: 390, height: 800, fontScale: 1 };
    const field = () => h(AppTextField(), { variant, value: '', onChangeText: () => undefined });
    const r = render(field());
    return [1, 1.15, 1.3, 2, 0.85, 1].map(fontScale => {
      state.window = { width: 390, height: 800, fontScale };
      act(() => r.update(field()));
      const style = r.root.findAll(n => n.props.$color !== undefined && typeof n.type !== 'string')[0].props.style;
      return style === undefined ? undefined : Object.assign({}, ...[style].flat().filter(Boolean)).minHeight;
    });
  };
  try {
    for (const variant of ['default', 'search']) {
      // 1.75 times 15, at 1.15, 1.3 and 2.
      assert.deepEqual(heights('km', variant), [undefined, 31, 35, 53, undefined, undefined], variant);
      assert.deepEqual(heights('en', variant), [undefined, undefined, undefined, undefined, undefined, undefined], variant);
    }
  } finally {
    Object.assign(state, { os: 'web', window: undefined, language: 'en' });
  }
});

check('an explicit accessibilityLabel names a field that has no visible label (the search pill)', () => {
  state.language = 'en';
  const r = render(h(AppTextField(), { variant: 'search', value: '', onChangeText: () => undefined, placeholder: 'Search', accessibilityLabel: 'Search curricula' }));
  assert.equal(ariaLabel(inputs(r)[0]), 'Search curricula');
});

check('Home: the search field is given its name (the placeholder text)', () => {
  state.isCorporate = true;
  state.language = 'en';
  const seen: any[] = [];
  const comps = extra['@/components'] as any;
  extra['@/components'] = new Proxy(comps, {
    get: (target, name: string) =>
      name === 'AppTextField' ? (p: any) => (seen.push(p), h('input', { 'aria-label': p.accessibilityLabel, placeholder: p.placeholder })) : target[name],
  });
  render(h(require('../../../screens/SubjectSelection/SubjectSelectionScreen').default));
  assert.equal(seen.length, 1);
  assert.equal(seen[0].accessibilityLabel, en.screen.subject.searchPlaceholder);
  assert.equal(seen[0].accessibilityLabel, seen[0].placeholder);
});

check('the question\'s attached-audio button has its own name; the default stays "Listen to the question"', () => {
  state.language = 'en';
  extra['@expo/vector-icons'] = { __esModule: true, MaterialIcons: (p: any) => h('icon', p) };
  const PracticeFile = require('../../practices/PracticeFile').default;
  const file = { filename: 'q.mp3', filetype: 2 };
  const button = (r: ReactTestRenderer) => r.root.findAll(n => typeof n.type === 'string' && n.props.role === 'button')[0];
  assert.equal(ariaLabel(button(render(h(PracticeFile, { id: 'q1', file })))), en.kit.audio.listenA11y);
  const named = render(h(PracticeFile, { id: 'q1', file, accessibilityLabel: en.kit.audio.listenAttachmentA11y }));
  assert.equal(ariaLabel(button(named)), en.kit.audio.listenAttachmentA11y);
  assert.notEqual(en.kit.audio.listenAttachmentA11y, en.kit.audio.listenA11y);
});

done();
