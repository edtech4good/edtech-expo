/**
 * The "please wait" page is drawn while the app's fonts are still loading. A
 * text that names a font before it is there can leave the phone's own font
 * kept under that name for as long as the app runs, so until then no text on the
 * page names one. The app's root layout tells the page whether they are loaded.
 *
 * Plain script run by `tsx` (package.json `test:kidsfoundations`). Exits
 * non-zero on the first failure.
 */
import {
  assert,
  check,
  done,
  extra,
  h,
  Pass,
  real,
  render,
  RN,
  services,
  state,
  THEME,
} from '../../../components/ui/__tests__/a11yHarness';
import type { ReactTestRenderer } from '../../../components/ui/__tests__/a11yHarness';

extra['@/assets'] = {
  __esModule: true,
  Images: new Proxy({}, { get: (_t, name) => ({ uri: String(name) }) }),
};
const components = extra['@/components'] as object;
extra['@/components'] = new Proxy(components, {
  get: (target: any, name: string) =>
    name === 'H2' ? real('../../texts/H2') : target[name],
});

const StartScreen = require('../StartScreen').default;

/** The font each node names, by property or style. */
const fontsNamed = (r: ReactTestRenderer) =>
  r.root
    .findAll(n => true)
    .map(
      n =>
        n.props.fontFamily ??
        Object.assign({}, ...[n.props.style].flat(5).filter(Boolean))
          .fontFamily,
    )
    .filter(Boolean);
const words = (r: ReactTestRenderer) =>
  r.root.findAll(
    n =>
      typeof n.type === 'string' &&
      n.children.includes('screen.login.welcomeMessage'),
  );

const page = (os: string, fontsLoaded?: boolean) => {
  state.os = os;
  state.isCorporate = false;
  return render(
    h(StartScreen, fontsLoaded === undefined ? {} : { fontsLoaded }),
  );
};

for (const language of ['en', 'km']) {
  check(
    `${language}: on a phone without the fonts, the words are there and no text names a font`,
    () => {
      state.language = language;
      for (const os of ['android', 'ios']) {
        const r = page(os, false);
        assert.ok(words(r).length > 0, 'the welcome words');
        assert.deepEqual(fontsNamed(r), [], os);
        const style = r.root.findAllByType(RN.Text)[0].props.style;
        assert.deepEqual(
          [style.fontSize, style.lineHeight, style.color, style.textAlign],
          [
            (THEME as any).fontSizes.h2,
            (THEME as any).lineHeights.h2,
            THEME.colors.primary,
            'center',
          ],
          os,
        );
      }
    },
  );

  check(
    `${language}: with the fonts, and on the web, the words are in the semi-bold font as before`,
    () => {
      state.language = language;
      const semi =
        language === 'km' ? /^NotoSansKhmerSemiBold$/ : /^PoppinsSemiBold$/;
      for (const [os, loaded] of [
        ['android', true],
        ['android', undefined],
        ['web', false],
      ] as const) {
        const fonts = fontsNamed(page(os, loaded));
        assert.ok(fonts.length > 0, `${os} ${loaded}`);
        for (const font of fonts) assert.match(font, semi);
      }
    },
  );
}

// ------------------------------------------- what the root layout hands the page
const Module = require('node:module');
const load = Module._load;
// The font files the layout requires are not code.
Module._load = function (request: string, ...rest: unknown[]) {
  return request.endsWith('.ttf') ? 1 : load.call(this, request, ...rest);
};
let fontsLoaded = false;
const given: unknown[] = [];
extra['@/screens'] = { __esModule: true, StartScreen: (p: { fontsLoaded?: boolean }) => (given.push(p.fontsLoaded), null) };
extra['expo-font'] = { __esModule: true, useFonts: () => [fontsLoaded, null] };
extra['expo-router'] = { __esModule: true, Slot: () => null };
extra['react-native-gesture-handler'] = { __esModule: true, GestureHandlerRootView: Pass };
extra['react-redux'] = { __esModule: true, Provider: Pass };
extra['redux-persist/integration/react'] = { __esModule: true, PersistGate: Pass };
extra['@/redux'] = { ...(extra['@/redux'] as object), persistor: {}, store: {} };
// The texts never finish loading here, so the layout stays on the start page.
extra['i18next'] = { __esModule: true, default: { use: () => ({ init: () => new Promise(() => undefined) }) } };
Object.assign(services, {
  Api: class {},
  ApiContext: require('react').createContext(null),
  useOrientationPolicy: () => undefined,
});

check('the root layout hands the start page whether the fonts are loaded', () => {
  const App = require('../../../../app/_layout').default;
  for (const loaded of [false, true]) {
    fontsLoaded = loaded;
    given.length = 0;
    render(h(App));
    assert.deepEqual([...new Set(given)], [loaded]);
  }
});

done();
