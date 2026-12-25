/**
 * The side of the kids ProgressCard that carries a status: the lesson number,
 * the description, a given picture, and the picture's size and the padding at
 * the widths where they change.
 *
 * Renders the REAL card over react-native-web (see
 * src/components/ui/__tests__/a11yHarness.ts) with the kids theme.
 *
 * Plain script run by `tsx` (package.json `test:kidslesson`). Exits non-zero
 * on the first failure.
 */
import {
  assert,
  check,
  done,
  extra,
  h,
  render,
  RN,
  services,
  state,
  THEME,
} from '../ui/__tests__/a11yHarness';
import type { ReactTestInstance, ReactTestRenderer } from '../ui/__tests__/a11yHarness';
import kidsTokens from '../../themes/tokens/kids';

Object.assign(THEME, kidsTokens, {
  breakpoints: { DEFAULT_MIN_WIDTH: 768, SIDEBAR_MIN_WIDTH: 1280 },
  fontSizes: { ...THEME.fontSizes, h4: 28, h6: 20 },
  layouts: { ...THEME.layouts, tiny: 4, small: 8, medium: 12, large: 16, xlarge: 24 },
});
extra['@/redux/slices'] = {
  ...(extra['@/redux/slices'] as object),
  getSelectedTheme: () => 'kids',
};
Object.assign(services, {
  useFont: require('../../services/hooks/useFont').default,
  useTypeRole: require('../../services/hooks/useTypeRole').default,
});
state.isCorporate = false;

const ProgressCard = require('../ProgressCard').default;
const PICTURE = { uri: 'https://media.test/first.png' };
const ANOTHER = { uri: 'https://media.test/second.png' };
const NAME = 'ការរាប់លេខ';
const EYEBROW = 'Lesson 3';
const DESCRIPTION = 'A description long enough to run past two lines on a narrow card.';
const withStatus = { status: 'todo', statusText: 'Not started' };

const draw = (width: number, props: Record<string, unknown> = withStatus): ReactTestRenderer => {
  state.window = { width, height: 1000 };
  return render(
    h(ProgressCard, {
      themeIndex: 0,
      image: PICTURE,
      title: NAME,
      eyebrow: EYEBROW,
      description: DESCRIPTION,
      testID: 'card',
      ...props,
    }),
  );
};
const flat = (style: unknown): Record<string, any> =>
  Array.isArray(style) ? Object.assign({}, ...style.map(flat)) : ((style as object) ?? {});
/** The react-native Text showing exactly `text`. */
const textNode = (r: ReactTestRenderer, text: string): ReactTestInstance => {
  const found = r.root.findAll(n => n.type === RN.Text && n.props.children === text);
  assert.equal(found.length, 1, `one text "${text}"`);
  return found[0];
};
const picture = (r: ReactTestRenderer) => r.root.findAll(n => n.type === 'img')[0];
/** The card's own left padding and the text column's padding. */
const padding = (r: ReactTestRenderer) => {
  const card = r.root.findAll(n => n.props.testID === 'card' && n.props.accessibilityRole === 'button')[0];
  const column = textNode(r, NAME).parent!;
  let box: ReactTestInstance = column;
  while (flat(box.props.style).padding === undefined) box = box.parent!;
  return [flat(card.props.style).paddingLeft, flat(box.props.style).padding];
};

check('the description of a status card has no line limit and is ink, not muted', () => {
  const description = textNode(draw(390), DESCRIPTION);
  assert.equal(description.props.numberOfLines, undefined);
  assert.equal(flat(description.props.style).color, kidsTokens.colors.onSurface);
  assert.notEqual(kidsTokens.colors.onSurface, kidsTokens.colors.onSurfaceVariant);
});

check('the card shows the picture it is given', () => {
  assert.equal(picture(draw(390)).props.source, PICTURE);
  assert.equal(picture(draw(390, { ...withStatus, image: ANOTHER })).props.source, ANOTHER);
});

check('the lesson number line is there, above the name', () => {
  const r = draw(390);
  textNode(r, EYEBROW);
  const texts = r.root.findAll(n => n.type === RN.Text).map(n => n.props.children);
  assert.ok(texts.indexOf(EYEBROW) < texts.indexOf(NAME), 'above the name');
});

check('the picture is 110 at a window of 847 and 145 at 848, where the card reaches 400', () => {
  for (const [width, size] of [[847, 110], [848, 145]]) {
    const style = flat(picture(draw(width)).props.style);
    assert.deepEqual([style.width, style.height], [size, size], `window ${width}`);
  }
});

check('a status card has padding 12 while narrower than 400, and 16 from there in a wide window', () => {
  // [window, padding]: the card is 358 and 468 (narrow windows), 399, 400, and 378 (three columns).
  for (const [width, space] of [[390, 12], [500, 12], [847, 12], [848, 16], [1200, 12]]) {
    assert.deepEqual(padding(draw(width)), [space, space], `window ${width}`);
  }
});

check('a card without a status keeps its padding: by the window alone', () => {
  for (const [width, space] of [[390, 12], [847, 16], [848, 16], [1200, 16]]) {
    assert.deepEqual(padding(draw(width, {})), [space, space], `window ${width}`);
  }
});

done();
