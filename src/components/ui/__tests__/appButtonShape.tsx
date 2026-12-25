/**
 * AppButton's shape comes from the theme: corporate draws exactly the numbers
 * it always has, kids draws the larger, squarer, flat ones.
 *
 * Plain script run by `tsx` (package.json `test:kidsfoundations`).
 */
import { check, done, h, render, assert, THEME, services } from './a11yHarness';
import corporateTokens from '../../../themes/tokens/corporate';
import kidsTokens from '../../../themes/tokens/kids';

services.useTypeRole = () => ({ fontFamily: 'Poppins', fontSize: 16, lineHeight: 24 });
const AppButton = require('../AppButton').default;

function shape(tokens: typeof corporateTokens, props: Record<string, unknown>) {
  Object.assign(THEME, tokens);
  const r = render(h(AppButton, { label: 'Go', ...props }));
  const box = r.root.findAll(n => '$height' in n.props)[0].props;
  // A loading button with no loading label draws none.
  const label = r.root.findAll(n => '$fontSize' in n.props)[0]?.props;
  return {
    height: box.$height,
    radius: box.$radius,
    border: box.$borderWidth,
    shadow: box.$shadowColor,
    hitSlop: box.hitSlop,
    fontSize: label?.$fontSize,
    lineHeight: label?.$lineHeight,
  };
}

const slop = (n: number) => ({ top: n, bottom: n, left: n, right: n });
const SIZES = ['lg', 'md', 'sm'] as const;

check('corporate: pill, 52/44/36 tall, 16/14/13 text, sm padded to 44', () => {
  const got = SIZES.map(size => shape(corporateTokens, { size }));
  assert.deepEqual(got.map(s => s.height), [52, 44, 36]);
  assert.deepEqual(got.map(s => s.fontSize), [16, 14, 13]);
  assert.deepEqual(got.map(s => s.radius), [999, 999, 999]);
  assert.deepEqual(got.map(s => s.hitSlop), [undefined, undefined, slop(4)]);
});
check('corporate: 1.5 outline on secondary; a glow under primary and destructive', () => {
  assert.equal(shape(corporateTokens, { variant: 'secondary' }).border, 1.5);
  assert.equal(shape(corporateTokens, {}).shadow, corporateTokens.shadows.glow);
  assert.equal(shape(corporateTokens, { variant: 'destructive' }).shadow, `${corporateTokens.colors.error}40`);
});
check('kids: 8 corners, 56/48/44 tall, 18/16/14 text, sm padded to 48', () => {
  const got = SIZES.map(size => shape(kidsTokens, { size }));
  assert.deepEqual(got.map(s => s.height), [56, 48, 44]);
  assert.deepEqual(got.map(s => s.fontSize), [18, 16, 14]);
  assert.deepEqual(got.map(s => s.radius), [8, 8, 8]);
  assert.deepEqual(got.map(s => s.hitSlop), [undefined, undefined, slop(2)]);
});
check('kids: 3 outline on secondary, and no glow', () => {
  assert.equal(shape(kidsTokens, { variant: 'secondary' }).border, 3);
  assert.equal(shape(kidsTokens, {}).shadow, undefined);
  assert.equal(shape(kidsTokens, { variant: 'destructive' }).shadow, undefined);
});

check('the label\'s line height follows its size at the button role\'s ratio', () => {
  // The role above is 16/24, so one and a half times the size, rounded.
  assert.deepEqual(SIZES.map(size => shape(corporateTokens, { size }).lineHeight), [24, 21, 20]);
  assert.deepEqual(SIZES.map(size => shape(kidsTokens, { size }).lineHeight), [27, 24, 21]);
});
check('no glow on a disabled or loading button, in either design', () => {
  for (const tokens of [corporateTokens, kidsTokens]) {
    for (const variant of ['primary', 'destructive']) {
      assert.equal(shape(tokens, { variant, disabled: true }).shadow, undefined, `${tokens.name} ${variant} disabled`);
      assert.equal(shape(tokens, { variant, loading: true }).shadow, undefined, `${tokens.name} ${variant} loading`);
    }
  }
});

done();
