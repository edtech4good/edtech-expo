/**
 * The "please wait" page is drawn while the app's fonts are still loading. A
 * text that names a font before it is there can leave the phone's own font
 * kept under that name for as long as the app runs, so until then no text on the
 * page names one.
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
  real,
  render,
  RN,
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

done();
