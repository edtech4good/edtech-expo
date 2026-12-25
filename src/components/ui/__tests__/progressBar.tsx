/**
 * ProgressBar in both designs: the kids default variant is a white edged track
 * with a blue fill, corporate has no edge at all, and the quiz variant is the
 * same in both.
 *
 * Plain script run by `tsx` (package.json `test:kidsfoundations`).
 */
import { check, done, h, render, assert, THEME, extra } from './a11yHarness';
import kids from '../../../themes/tokens/kids';
import corporate from '../../../themes/tokens/corporate';

extra['react-native-reanimated'] = {
  __esModule: true,
  default: { View: (p: any) => h('div', { 'data-fill': true, style: p.style }) },
  Easing: { bezier: () => undefined },
  useAnimatedStyle: (make: () => object) => make(),
  useSharedValue: (value: unknown) => ({ value }),
  withTiming: (value: unknown) => value,
};

const ProgressBar = require('../ProgressBar').default;

const flat = (style: unknown): Record<string, any> =>
  Array.isArray(style) ? Object.assign({}, ...style.map(flat)) : ((style as object) ?? {});
const hex = (c: string): string => {
  const m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c);
  return m ? '#' + [m[1], m[2], m[3]].map(v => Number(v).toString(16).padStart(2, '0')).join('').toUpperCase() : c.toUpperCase();
};

/** The track and fill styles of a bar drawn with the given design's tokens. */
function draw(tokens: typeof kids, props: Record<string, unknown> = {}) {
  Object.assign(THEME, tokens);
  const r = render(h(ProgressBar, { progress: 0.4, testID: 'bar', ...props }));
  const track = r.root.findAll(n => typeof n.type === 'string' && n.props['data-testid'] === 'bar')[0];
  const fill = r.root.findAll(n => typeof n.type === 'string' && n.props['data-fill'])[0];
  return { track: flat(track.props.style), fill: flat(fill.props.style) };
}
const borderKeys = (style: Record<string, unknown>) =>
  Object.keys(style).filter(k => /^border.*(Width|Color)$/.test(k));

check('kids: a white track with a 1px dark edge and a blue fill, 8 high', () => {
  const { track, fill } = draw(kids);
  assert.equal(track.height, '8px');
  assert.equal(hex(track.backgroundColor), kids.colors.surface);
  assert.equal(track.borderTopWidth, '1px');
  assert.equal(hex(track.borderTopColor), kids.colors.outline);
  assert.equal(hex(fill.backgroundColor), kids.colors.primary);
  assert.equal(fill.height, 6, 'the fill sits inside the edge');
  assert.equal(fill.width, '40%');
});
check('kids: a height that is passed is used', () => {
  const { track, fill } = draw(kids, { height: 12 });
  assert.equal(track.height, '12px');
  assert.equal(fill.height, 10);
});
check('corporate: the dark track and green fill, 6 high, with no border in its styles', () => {
  const { track, fill } = draw(corporate);
  assert.equal(track.height, '6px');
  assert.equal(hex(track.backgroundColor), corporate.colors.progressTrack);
  assert.equal(hex(fill.backgroundColor), corporate.colors.success);
  assert.equal(fill.height, 6);
  assert.deepEqual(borderKeys(track), []);
  assert.equal(draw(corporate, { height: 5 }).track.height, '5px');
});
check('the quiz variant: a hairline track and blue fill, 4 high and unedged, in both designs', () => {
  for (const tokens of [kids, corporate]) {
    const { track, fill } = draw(tokens, { variant: 'quiz' });
    assert.equal(track.height, '4px');
    assert.equal(hex(track.backgroundColor), tokens.colors.divider);
    assert.equal(hex(fill.backgroundColor), tokens.colors.primary);
    assert.equal(fill.height, 4);
    assert.deepEqual(borderKeys(track), []);
  }
});

done();
