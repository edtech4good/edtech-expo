/**
 * The kids award rosette (awards/AwardRosette.tsx): earned, new and not earned
 * yet differ in shape, the number stays readable at the smallest size, and
 * nothing is drawn outside the picture.
 *
 * The REAL component drawn over react-native-web (see
 * src/components/ui/__tests__/a11yHarness.ts), its SVG shapes standing in under
 * their own names.
 *
 * Plain script run by `tsx` (package.json `test:kidspictures`). Exits non-zero
 * on the first failure.
 */
import { assert, check, done, extra, h, render, services, THEME } from '../../../components/ui/__tests__/a11yHarness';
import kidsTokens from '../../../themes/tokens/kids';

Object.assign(THEME, kidsTokens);
services.useFont = () => 'f';
extra['react-native-svg'] = {
  __esModule: true,
  default: (p: any) => h('svg', p),
  Circle: (p: any) => h('circle', p),
  Path: (p: any) => h('path', p),
};
const AwardRosette = require('../awards/AwardRosette').default;

const { colors } = kidsTokens;
const COLOR = '#16729A';
const draw = (props: Record<string, unknown> = {}) =>
  render(h(AwardRosette, { number: 7, earned: true, color: COLOR, ...props }));
type Drawn = ReturnType<typeof draw>;
const shapes = (r: Drawn) => r.root.findAll(n => n.type === 'path' || n.type === 'circle').map(n => n.props);
/** The props React elements were given, before react-native-web turns them into DOM. */
const propsOf = (r: Drawn, match: (p: any) => boolean) =>
  r.root.findAll(n => typeof n.type !== 'string' && match(n.props)).map(n => n.props);
const inColour = (r: Drawn) => shapes(r).filter(p => p.fill === COLOR || p.stroke === COLOR);
const numberOf = (r: Drawn, text: string) => {
  const [props] = propsOf(r, p => String(p.children) === text && !!p.style?.fontSize);
  assert.ok(props, `the number ${text} is shown`);
  return props;
};

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(i => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

check('earned: petals, two ears and ribbons in the programme colour, no dashes, the number in ink', () => {
  const r = draw();
  assert.equal(inColour(r).length, 4);
  assert.ok(shapes(r).every(p => !p.strokeDasharray));
  assert.equal(numberOf(r, '7').style.color, colors.onSurface);
});
check('not earned: one dashed outline that stands out, nothing in the programme colour', () => {
  const r = draw({ earned: false });
  assert.equal(shapes(r).length, 1);
  assert.equal(inColour(r).length, 0);
  const [outline] = shapes(r);
  assert.ok(outline.strokeDasharray && outline.strokeWidth >= 4);
  for (const ground of [colors.surface, colors.background])
    assert.ok(contrast(outline.stroke, ground) >= 3, `${outline.stroke} on ${ground}`);
  assert.ok(contrast(numberOf(r, '7').style.color, outline.fill) >= 4.5);
});
check('new: the same rosette with confetti, and only when it is earned', () => {
  const plain = shapes(draw());
  const fresh = shapes(draw({ isNew: true }));
  assert.deepEqual(fresh.slice(0, plain.length), plain);
  assert.equal(fresh.length - plain.length, 6);
  assert.equal(shapes(draw({ earned: false, isNew: true })).length, 1);
});
check('the number: at least 14 px at the smallest size, on one line inside the hole, none for 0', () => {
  for (const [number, text] of [[7, '7'], [12, '12']] as const)
    for (const earned of [true, false]) {
      const r = draw({ number, earned });
      const { style } = numberOf(r, text);
      assert.ok(style.fontSize >= 14, `${text}: ${style.fontSize}`);
      const hole = shapes(draw()).find(p => p.fill === colors.surface && !p.fillOpacity)!;
      assert.ok(Math.abs(style.top + style.lineHeight / 2 - (hole.cy * 44) / 100) < 0.01, 'in the middle of the hole');
      assert.ok(style.lineHeight <= (2 * hole.r * 44) / 100 + 0.01);
    }
  assert.equal(propsOf(draw({ number: 0 }), p => !!p.style?.fontSize).length, 0);
});
check('a picture only: screen readers skip it, and the number does not grow out of it with large text', () => {
  const r = draw();
  assert.ok(propsOf(r, p => p['aria-hidden'] === true && p.importantForAccessibility === 'no-hide-descendants').length > 0);
  assert.equal(numberOf(r, '7').allowFontScaling, false);
});
check('everything stays inside the 100 x 100 box', () => {
  for (const props of [{ isNew: true }, { earned: false }])
    for (const p of shapes(draw(props))) {
      const edge = (p.strokeWidth ?? 0) / 2;
      const points: number[][] = p.d
        ? [...p.d.matchAll(/(?:[ML]|A[\d.]+ [\d.]+ 0 \d \d )([\d.]+) ([\d.]+)/g)].map(m => [+m[1], +m[2]])
        : [[p.cx - p.r, p.cy - p.r], [p.cx + p.r, p.cy + p.r]];
      assert.ok(points.length > 1);
      for (const at of points) for (const n of at) assert.ok(n - edge >= 0 && n + edge <= 100, `${n} in ${p.d ?? 'a circle'}`);
    }
});

done();
