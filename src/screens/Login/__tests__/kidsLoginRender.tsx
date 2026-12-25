/**
 * The kids sign-in page, rendered with the real form fields, button, dialog and
 * react-hook-form, in Khmer:
 *  - both fields are named in Khmer, the button keeps its Khmer words;
 *  - the language switch is a radio group with one checked language;
 *  - wrong credentials show the reviewed message at the field, with no dialog;
 *    a network failure still opens the dialog;
 *  - the mascot is left out of a short phone window.
 *
 * Plain script run by `tsx` (package.json `test:kidsaccount`). Exits non-zero
 * on the first failure.
 */
import { act, assert, check, done, extra, h, isHeading, hostWithText, render, services, state, THEME, Pass, Box } from '../../../components/ui/__tests__/a11yHarness';
import type { ReactTestInstance, ReactTestRenderer } from '../../../components/ui/__tests__/a11yHarness';
import kidsTokens from '../../../themes/tokens/kids';
import km from '../../../locales/km.json';

// react-native-web's TextInput looks at document.activeElement in an effect; there is no DOM here.
(globalThis as any).document ??= { activeElement: null };

let height = 800;
let width = 390;
state.isCorporate = false;
state.language = 'km';
Object.assign(THEME, kidsTokens, {
  breakpoints: { DEFAULT_MIN_WIDTH: 768 },
  layouts: { ...THEME.layouts, divider: 2, defaultRadius: 8, defaultComponentSize: 64 },
});

const Module = require('node:module');
const load = Module._load;
Module._load = function (request: string, ...rest: unknown[]) {
  const loaded = load.call(this, request, ...rest);
  if (request === 'react-native')
    return new Proxy(loaded, {
      get: (target, k) => (k === 'useWindowDimensions' ? () => ({ width, height }) : target[k]),
    });
  return loaded;
};

const khmer = (key: string): string =>
  key.split('.').reduce<any>((node, part) => node?.[part], km) ?? key;
extra['react-i18next'] = { __esModule: true, useTranslation: () => ({ t: khmer }) };
delete extra['react-hook-form'];
extra['@expo/vector-icons'] = { __esModule: true, MaterialCommunityIcons: () => null };
extra['@/assets'] = { __esModule: true, Images: new Proxy({}, { get: (_t, name) => ({ uri: String(name) }) }) };
const glyph = () => null;
extra['react-native-svg'] = { __esModule: true, default: glyph, Circle: glyph, Line: glyph, Path: glyph };
const button = (p: any) => h('button', { onClick: p.onPress }, p.children);
extra['./buttons/FilledButton'] = { __esModule: true, default: button };
extra['./buttons/OutlineButton'] = { __esModule: true, default: button };
extra['./texts/H5'] = { __esModule: true, default: (p: any) => h('span', null, p.children) };
extra['@/components'] = {
  __esModule: true,
  get AppButton() {
    return require('../../../components/ui/AppButton').default;
  },
  get FormAppTextField() {
    return require('../../../components/forms/FormAppTextField').default;
  },
  get GenericModal() {
    return require('../../../components/GenericModal').default;
  },
  LayoutScrollView: (p: any) => h('scroller', { useScroll: p.useScroll }, p.children),
  DefaultBackgroundImage: () => null,
  PoweredBy: () => h('mark'),
  DebugDisplay: () => null,
  SizedBox: Box,
  Expanded: Pass,
  Row: Pass,
  EyebrowText: Pass,
};

let auth: Record<string, unknown> = { error: '' };
services.useAuth = () => ({ login: () => undefined, resetError: () => undefined, isLogginIn: false, ...auth });

const Screen = () => h(require('../LoginScreen').default, {});
function open(): ReactTestRenderer {
  auth = { error: '' };
  return render(h(Screen));
}
/** The sign-in attempt comes back with `failure`. */
function fail(r: ReactTestRenderer, failure: Record<string, unknown>) {
  auth = failure;
  act(() => r.update(h(Screen)));
}
const inputs = (r: ReactTestRenderer) => r.root.findAll(n => n.type === ('input' as any));
const dialog = (r: ReactTestRenderer) => r.root.findByType('modal' as any);
const textHosts = (r: ReactTestRenderer, text: string) =>
  r.root.findAll(n => typeof n.type === 'string' && n.children.length === 1 && n.children[0] === text);
const pictures = (r: ReactTestRenderer, uri: string) =>
  r.root.findAll(n => n.type === ('img' as any) && n.props.source?.uri === uri);
const radio = (r: ReactTestRenderer, id: string): ReactTestInstance =>
  r.root.findAll(n => n.props.testID === id && n.props.accessibilityRole === 'radio')[0];

check('both fields are named in Khmer, one text and one password', () => {
  const [user, pass] = inputs(open());
  assert.equal(user.props['aria-label'], km.screen.login.usernameLabel);
  assert.equal(pass.props['aria-label'], km.screen.login.passwordLabel);
  assert.equal(user.props.type ?? 'text', 'text');
  assert.equal(pass.props.type, 'password');
});

check('the form has a heading, and the button keeps its Khmer words', () => {
  const r = open();
  assert.equal(isHeading(hostWithText(r, km.screen.login.welcomeTitle)), true);
  hostWithText(r, km.screen.login.loginButton);
  assert.ok(r.root.findAll(n => n.props.testID === 'login-submit').length > 0);
});

check('the language switch is a radio group with one checked, 48 high', () => {
  const r = open();
  assert.ok(r.root.findAll(n => n.props.accessibilityRole === 'radiogroup').length > 0);
  const checked = ['login-lang-en', 'login-lang-km'].filter(id => radio(r, id).props.accessibilityState.checked);
  assert.deepEqual(checked, ['login-lang-km']);
  assert.equal(radio(r, 'login-lang-km').props.style.minHeight, 48);
  assert.notEqual(radio(r, 'login-lang-km').props.style.borderColor, 'transparent');
});

for (const [name, failure] of [
  ['with the failure code', { error: 'Error: 400', errorStatus: 400, errorCode: 'LOGIN_FAILED' }],
  ['from an older server', { error: 'Error: 400', errorStatus: 400, errorMessage: 'User/Password not matching' }],
] as const) {
  check(`wrong credentials ${name}: the message is at the field and no dialog opens`, () => {
    const r = open();
    fail(r, failure);
    assert.equal(textHosts(r, km.screen.login.invalidCredentialsError).length, 1);
    assert.equal(dialog(r).props.visible, false);
    assert.equal(textHosts(r, 'Error: 400').length, 0);
  });
}

check('a network failure opens the dialog, with the Khmer message', () => {
  const r = open();
  fail(r, { error: 'Error: network', errorProblem: 'NETWORK_ERROR' });
  assert.equal(dialog(r).props.visible, true);
  assert.equal(textHosts(r, km.screen.login.cannotConnectError).length, 1);
  assert.equal(textHosts(r, km.screen.login.invalidCredentialsError).length, 0);
});

check('phone: the mascot stands on a tall window and is left out of a short one', () => {
  assert.equal(pictures(open(), 'DefaultCharacter').length, 1);
  height = 640;
  const r = open();
  assert.equal(pictures(r, 'DefaultCharacter').length, 0);
  assert.equal(pictures(r, 'BrandLogo').length, 1);
  height = 800;
});

check('typing again clears the message and the red edges', () => {
  const r = open();
  act(() => inputs(r)[0].props.onChange({ target: { value: 'a' }, nativeEvent: { text: 'a' } }));
  fail(r, { error: 'Error: 400', errorStatus: 400, errorCode: 'LOGIN_FAILED' });
  const red = () =>
    r.root.findAll(n => typeof n.type !== 'string' && n.props.$borderColor === kidsTokens.colors.error && n.props.$borderWidth === 2).length;
  assert.ok(red() > 0, 'red edges after the failure');
  assert.equal(textHosts(r, km.screen.login.invalidCredentialsError).length, 1);
  act(() => inputs(r)[1].props.onChange({ target: { value: 'b' }, nativeEvent: { text: 'b' } }));
  assert.equal(red(), 0);
  assert.equal(textHosts(r, km.screen.login.invalidCredentialsError).length, 0);
});

check('the page can scroll, on a phone and from 768 wide', () => {
  for (const w of [390, 1024]) {
    width = w;
    assert.equal(open().root.findByType('scroller' as any).props.useScroll, true);
  }
  width = 390;
});

for (const w of [390, 1024]) {
  check(`${w} wide: the powered-by strip follows the form, in its own space, and takes no touches`, () => {
    width = w;
    const r = open();
    const all = r.root.findAll(n => typeof n.type === 'string');
    const mark = all.findIndex(n => n.type === ('mark' as any));
    const last = all.map(n => n.type === ('input' as any)).lastIndexOf(true);
    const submit = all.findIndex(n => n.children.length === 1 && n.children[0] === km.screen.login.loginButton);
    assert.ok(mark > submit && submit > last, 'form, then strip');
    const strip = r.root.findAll(n => typeof n.type !== 'string' && n.props.pointerEvents === 'none' && n.findAllByType('mark' as any).length === 1);
    assert.ok(strip.length > 0, 'the strip takes no touches');
    assert.equal(strip[0].props.style.position, undefined);
    assert.equal(strip[0].props.style.height, 60);
    width = 390;
  });
}

check('from 768 wide: columns side by side and the full-size logo; a phone has neither', () => {
  const shape = (w: number) => {
    width = w;
    const r = open();
    const columns = r.root.findAll(n => typeof n.type !== 'string' && n.props.style?.flexDirection === 'row' && n.props.style?.flexGrow === 1);
    const logo = pictures(r, 'BrandLogo')[0].props.style.width;
    width = 390;
    return [columns.length > 0, logo];
  };
  assert.deepEqual(shape(767), [false, 280]);
  assert.deepEqual(shape(768), [true, 320]);
});

for (const corporate of [true, false]) {
  check(`${corporate ? 'corporate' : 'kids'}: the web is told the chosen language`, () => {
    state.isCorporate = corporate;
    const told = open()
      .root.findAll(n => typeof n.type === 'string' && n.props.role === 'radio')
      .map(n => n.props['aria-checked']);
    assert.deepEqual(told, [false, true]);
    state.isCorporate = false;
  });
}

check('phone 360 wide: the logo is no wider than 280', () => {
  width = 360;
  assert.equal(pictures(open(), 'BrandLogo')[0].props.style.width, 280);
  width = 390;
});

done();
