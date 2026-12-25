/**
 * Which half of the type scale is read, per design, device and window
 * (useNavShell's `usesTabletType`, read by useTypeRole), and the question kit's
 * scale that follows it.
 *
 * Plain script run by `tsx` (package.json `test:kidsfoundations`).
 */
import Module from 'node:module';
import assert from 'node:assert/strict';
import React from 'react';
import kids from '../../themes/tokens/kids';
import corporate from '../../themes/tokens/corporate';

let os = 'android';
let width = 390;
let screen = { width: 390, height: 844 };
let design: 'kids' | 'corporate' = 'kids';
let language = 'en';

const anyModule = Module as any;
const load = anyModule._load;
anyModule._load = function (request: string, ...rest: unknown[]) {
  if (request === 'react-native')
    return {
      Platform: { get OS() { return os; } },
      useWindowDimensions: () => ({ width, height: 800 }),
      Dimensions: { get: () => screen },
    };
  if (request === 'styled-components/native')
    return {
      __esModule: true,
      useTheme: () => ({
        ...(design === 'kids' ? kids : corporate),
        breakpoints: { SIDEBAR_MIN_WIDTH: 1280, DEFAULT_MIN_WIDTH: 768 },
      }),
    };
  if (request === '@/redux') return { useAppSelector: (select: () => unknown) => select() };
  if (request === '@/redux/slices')
    return { getSelectedLanguage: () => language, getSelectedTheme: () => design };
  if (request === '@/services' || /(^|\/)useFont$/.test(request))
    return { __esModule: true, default: () => 'font', useFont: () => 'font' };
  return load.call(this, request, ...rest);
};

// eslint-disable-next-line import/first
import TestRenderer, { act } from 'react-test-renderer';

const useNavShell = require('../hooks/useNavShell').default;
const useTypeRole = require('../hooks/useTypeRole').default;
const { useKitScale, useTileText, useSmallText } = require('../../components/kit/kitText');
const { setLessonMounted } = require('../lessonMounted');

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

function read(setup: { design: typeof design; os?: string; width: number; screen?: [number, number]; language?: string }) {
  design = setup.design;
  os = setup.os ?? 'android';
  width = setup.width;
  const [w, h] = setup.screen ?? [setup.width, 800];
  screen = { width: w, height: h };
  language = setup.language ?? 'en';
  let seen: any;
  const Probe = () => {
    seen = {
      tablet: useNavShell().usesTabletType,
      body: useTypeRole('body'),
      title: useTypeRole('screenTitle'),
      scale: useKitScale(),
      tile: useTileText(),
      small: useSmallText(),
    };
    return null;
  };
  let r!: TestRenderer.ReactTestRenderer;
  act(() => { r = TestRenderer.create(React.createElement(Probe)); });
  act(() => r.unmount());
  return seen;
}

const size = (t: { fontSize: number; lineHeight: number }) => [t.fontSize, t.lineHeight];

check('kids on a phone: phone sizes, kit at 1.2', () => {
  const s = read({ design: 'kids', width: 390, screen: [390, 844] });
  assert.equal(s.tablet, false);
  assert.deepEqual(size(s.body), [16, 24]);
  assert.deepEqual(size(s.title), [28, 36]);
  assert.equal(s.scale, 1.2);
  assert.deepEqual(size(s.tile), [20, 26]);
  assert.deepEqual(size(s.small), [16, 20]);
});
check('kids on a tablet: tablet sizes for every role, kit at 1.35', () => {
  const s = read({ design: 'kids', width: 1280, screen: [1280, 800] });
  assert.equal(s.tablet, true);
  assert.deepEqual(size(s.body), [18, 28]);
  assert.deepEqual(size(s.title), [34, 42]);
  assert.equal(s.scale, 1.35);
  assert.deepEqual(size(s.tile), [23, 30]);
  assert.deepEqual(size(s.small), [18, 23]);
});
check('kids phone turned sideways (full-screen video) stays a phone', () => {
  const s = read({ design: 'kids', width: 844, screen: [844, 390] });
  assert.equal(s.tablet, false);
  assert.deepEqual(size(s.body), [16, 24]);
  assert.equal(s.scale, 1.2);
});
check('kids on the web goes by the window width alone', () => {
  assert.equal(read({ design: 'kids', os: 'web', width: 390, screen: [390, 844] }).tablet, false);
  const wide = read({ design: 'kids', os: 'web', width: 768, screen: [390, 844] });
  assert.equal(wide.tablet, true);
  assert.equal(wide.scale, 1.35);
  assert.equal(read({ design: 'kids', os: 'web', width: 767, screen: [767, 800] }).scale, 1.2);
});
check('kids Khmer: the kit keeps Khmer leading', () => {
  const s = read({ design: 'kids', width: 390, screen: [390, 844], language: 'km' });
  assert.deepEqual(size(s.body), [16, 28]);
  assert.deepEqual(size(s.tile), [20, 36]);
  assert.deepEqual(size(s.small), [16, 26]);
});
check('corporate: the rail reads tablet sizes, a phone does not, and the kit is unchanged on both', () => {
  const rail = read({ design: 'corporate', width: 1000, screen: [1000, 700] });
  assert.equal(rail.tablet, true);
  assert.deepEqual(size(rail.title), [34, 40]);
  const phone = read({ design: 'corporate', width: 844, screen: [844, 390] });
  assert.equal(phone.tablet, false);
  assert.deepEqual(size(phone.title), [28, 34]);
  for (const s of [rail, phone]) {
    assert.equal(s.scale, 1);
    assert.deepEqual(size(s.tile), [17, 22]);
    assert.deepEqual(size(s.small), [13, 17]);
  }
  assert.deepEqual(size(read({ design: 'corporate', width: 390, screen: [390, 844], language: 'km' }).tile), [17, 30]);
});

check('corporate: a shell held by an open lesson keeps the phone type when the window widens', () => {
  design = 'corporate';
  os = 'web';
  width = 390;
  screen = { width: 390, height: 844 };
  let seen: any;
  const Probe = () => {
    seen = useNavShell();
    return null;
  };
  let r!: TestRenderer.ReactTestRenderer;
  act(() => { r = TestRenderer.create(React.createElement(Probe)); });
  act(() => { setLessonMounted(true); });
  width = 900;
  act(() => { r.update(React.createElement(Probe)); });
  assert.equal(seen.shell, 'tabs');
  assert.equal(seen.usesTabletType, false);
  act(() => { setLessonMounted(false); });
  assert.equal(seen.usesTabletType, true);
  act(() => r.unmount());
});

console.log(`\n${passed} checks passed`);
