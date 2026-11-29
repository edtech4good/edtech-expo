/**
 * Curriculum card progress pill (D-01): white text on the mint `success` fill
 * was about 1.8:1. The pill now carries the corporate ink (`onBackground`).
 * The card also drops its drop shadow and keeps the 1px hairline.
 *
 * Renders the REAL CurriculumCard (react-test-renderer over react-native-web,
 * see nativeStubs.ts) and reads the colours it actually draws: the pill's
 * background from its box, its text colour from its label, then asserts the
 * pair is at least 4.5:1 with the kit's own `ratio` helper.
 *
 * Plain script run by `tsx` (package.json `test:cardpill`). Exits non-zero on
 * the first failure.
 */
import '../../practices/__tests__/nativeStubs';
import Module from 'node:module';
import assert from 'node:assert/strict';
import React from 'react';

import corporateTokens from '../../../themes/tokens/corporate';

const h = React.createElement;
const extra: Record<string, unknown> = {
  // The corporate tokens, plus the one font-size table EyebrowText reads.
  'styled-components/native': {
    __esModule: true,
    useTheme: () => ({ ...corporateTokens, fontSizes: { caption: 12 } }),
  },
  '@/redux': { __esModule: true, useAppSelector: (select: (s: unknown) => unknown) => select({ setting: { language: 'en' } }) },
  '@/redux/slices': { __esModule: true, getSelectedLanguage: (s: { setting: { language: string } }) => s.setting.language },
  'react-native-reanimated': {
    __esModule: true,
    default: { createAnimatedComponent: (c: unknown) => c, View: (p: any) => h('div', p, p.children) },
    Easing: { bezier: () => undefined },
    useSharedValue: (v: unknown) => ({ value: v }),
    useAnimatedStyle: () => ({}),
    withTiming: (v: unknown) => v,
  },
};
const anyModule = Module as any;
const load = anyModule._load;
anyModule._load = function (request: string, ...rest: unknown[]) {
  if (request === '@/services')
    return {
      __esModule: true,
      useFont: require('../../../services/hooks/useFont').default,
      useTypeRole: () => ({ fontFamily: 'NotoSansKhmer', fontSize: 20, lineHeight: 26 }),
    };
  if (request in extra) return extra[request];
  return load.call(this, request, ...rest);
};

// eslint-disable-next-line import/first
import TestRenderer, { act, ReactTestInstance } from 'react-test-renderer';
// eslint-disable-next-line import/first
import corporate from '../../../themes/tokens/corporate';
// eslint-disable-next-line import/first
import { ratio } from '../../kit/__tests__/contrast';

const C = corporate.colors;
let passed = 0;
function check(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`ok  ${name}`);
  } catch (e) {
    console.error(`FAIL ${name}`);
    throw e;
  }
}

const flat = (style: unknown): Record<string, any> =>
  Array.isArray(style) ? Object.assign({}, ...style.map(flat)) : ((style as object) ?? {});
/** react-native-web hands colours back as rgba(r,g,b,a); normalise to #rrggbb. */
const hex = (c: string): string => {
  const m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c);
  return m
    ? '#' + [m[1], m[2], m[3]].map(v => Number(v).toString(16).padStart(2, '0')).join('')
    : c.toLowerCase();
};

function render(props: Record<string, unknown>) {
  const CurriculumCard = require('../CurriculumCard').default;
  let r!: TestRenderer.ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(h(CurriculumCard, { title: 'Course', ...props }));
  });
  return r;
}

/** The text node showing the percentage, and the nearest ancestor that paints a background. */
function pill(r: TestRenderer.ReactTestRenderer) {
  const label = r.root.findAll(
    n => typeof n.type === 'string' && n.children.length === 1 && n.children[0] === '50%',
  )[0];
  let box: ReactTestInstance | null = label;
  while (box && !flat(box.props.style).backgroundColor) box = box.parent;
  return { label, box: box! };
}

check('the pill text colour is the corporate ink', () => {
  const { label } = pill(render({ progress: 0.5 }));
  assert.equal(hex(flat(label.props.style).color), hex(C.onBackground));
  assert.equal(hex(C.onBackground), '#09101d');
});
check('the pill sits on the mint success fill', () => {
  const { box } = pill(render({ progress: 0.5 }));
  assert.equal(hex(flat(box.props.style).backgroundColor), hex(C.success));
});
check('the drawn pair (read from the render) is at least 4.5:1', () => {
  const { label, box } = pill(render({ progress: 0.5 }));
  const r = ratio(hex(flat(label.props.style).color), hex(flat(box.props.style).backgroundColor));
  console.log(`    pill contrast ${r.toFixed(2)}:1`);
  assert.ok(r >= 4.5, `pill contrast ${r.toFixed(2)}:1`);
});
check('the old pair (onPrimary on success) really was under 4.5:1', () => {
  assert.ok(ratio(C.onPrimary, C.success) < 4.5);
});
check('the card keeps its hairline and has no drop shadow', () => {
  const r = render({ progress: 0.5 });
  const card = r.root.findAll(n => flat(n.props.style).borderWidth === 1)[0];
  const s = flat(card.props.style);
  assert.equal(hex(s.borderColor), hex(C.divider));
  for (const k of ['shadowColor', 'shadowOffset', 'shadowOpacity', 'shadowRadius', 'elevation'])
    assert.equal(s[k], undefined, `${k} must be gone`);
});

console.log(`\n${passed} checks passed`);
