/**
 * Profile "Date of birth" (both editions). The row used to show the learner's
 * JOIN date (`dateofjoin`). It must show `dateofbirth` (the sign-in token
 * carries it, formatted by the API like `dateofjoin`), and the same "no
 * answer" text Phone uses when it is empty or missing.
 *
 * Renders the REAL StudentProfileScreen (react-test-renderer over
 * react-native-web, see nativeStubs.ts) with the layout components reduced to
 * text hosts. The two dates are different on purpose and the Profile's "Member
 * since" line keeps showing the join date.
 *
 * Plain script run by `tsx` (package.json `test:profile`). Exits non-zero on
 * the first failure.
 */
import '../../../components/practices/__tests__/nativeStubs';
import Module from 'node:module';
import assert from 'node:assert/strict';
import React from 'react';

import corporateTokens from '../../../themes/tokens/corporate';
import kidsTokens from '../../../themes/tokens/kids';

const h = React.createElement;
const t = (key: string) => key;
let isCorporate = true;
let profile: Record<string, unknown> = {};

const TEXT_HOSTS = /^(H\d|SH\d|EyebrowText)$/;
const components = new Proxy(
  {},
  {
    get: (_t, name: string) => {
      if (name === '__esModule') return true;
      const { Text, View } = require('react-native-web');
      if (name === 'Chip') return (p: any) => h(Text, null, p.label);
      if (TEXT_HOSTS.test(name)) return (p: any) => h(Text, null, p.children);
      // SizedBox.Large and friends are components hanging off a component.
      const box: any = (p: any) => h(View, null, p.children);
      return new Proxy(box, { get: (t, k) => (typeof k === 'string' && /^[A-Z]/.test(k) ? box : t[k]) });
    },
  },
);
const extra: Record<string, unknown> = {
  // The kids branch reads kids tokens (fontSizes, layouts); corporate reads corporate.
  'styled-components/native': {
    __esModule: true,
    useTheme: () => ({
      ...(isCorporate ? corporateTokens : kidsTokens),
      layouts: { pageHorizontalPadding: 20, pageVerticalPadding: 20, large: 24 },
      fontSizes: { h5: 20 },
      breakpoints: { DEFAULT_MIN_WIDTH: 768 },
    }),
  },
  '@/components': components,
  'react-i18next': { __esModule: true, useTranslation: () => ({ t }) },
  'expo-router': { __esModule: true, useNavigation: () => ({ setOptions: () => undefined }) },
};
const anyModule = Module as any;
const load = anyModule._load;
anyModule._load = function (request: string, ...rest: unknown[]) {
  if (request === '@/services')
    return {
      __esModule: true,
      useAuth: () => ({ profile }),
      useDesign: () => ({ isCorporate }),
      useFont: () => 'NotoSansKhmer',
      useTypeRole: () => ({ fontFamily: 'NotoSansKhmer', fontSize: 16, lineHeight: 28 }),
    };
  if (request in extra) return extra[request];
  return load.call(this, request, ...rest);
};

// eslint-disable-next-line import/first
import TestRenderer, { act, ReactTestRendererJSON } from 'react-test-renderer';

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

const BORN = '2012/03/09';
const JOINED = '2020/01/05';

/** Every text string on screen, in document order. */
function texts(node: ReactTestRendererJSON | ReactTestRendererJSON[] | null): string[] {
  if (!node) return [];
  if (Array.isArray(node)) return node.flatMap(texts);
  return (node.children ?? []).flatMap(c => (typeof c === 'string' ? [c] : texts(c)));
}

function render(corporate: boolean, p: Record<string, unknown>): string[] {
  isCorporate = corporate;
  profile = {
    studentfirstname: 'Ann',
    studentlastname: 'Lee',
    schoolusername: 'ann.lee',
    contact: '012345678',
    dateofjoin: JOINED,
    ...p,
  };
  const StudentProfileScreen = require('../StudentProfileScreen').default;
  let r: TestRenderer.ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(h(StudentProfileScreen));
  });
  return texts(r!.toJSON());
}

const LABEL = 'screen.profile.dateOfBirthLabel';
const NA = 'screen.profile.n/a';

check('corporate: the text after the Date of birth label is the date of birth', () => {
  const all = render(true, { dateofbirth: BORN });
  assert.equal(all[all.indexOf(LABEL) + 1], BORN);
});
check('corporate: the join date is not under the Date of birth label', () => {
  const all = render(true, { dateofbirth: BORN });
  assert.notEqual(all[all.indexOf(LABEL) + 1], JOINED);
});
check('corporate: "Member since" still shows the join date', () => {
  const all = render(true, { dateofbirth: BORN });
  assert.ok(all.some(s => s.includes('screen.profile.memberSinceLabel') && s.includes(JOINED)));
});
for (const empty of [null, undefined, '', '   ']) {
  check(`corporate: dateofbirth ${JSON.stringify(empty)} shows the no-answer text`, () => {
    const all = render(true, { dateofbirth: empty });
    assert.equal(all[all.indexOf(LABEL) + 1], NA);
  });
}
check('corporate: an ISO date-time keeps the date part only', () => {
  const all = render(true, { dateofbirth: '2012-03-09T00:00:00.000Z' });
  assert.equal(all[all.indexOf(LABEL) + 1], '2012-03-09');
});
check('kids: the date of birth is shown and the join date is not shown at all', () => {
  const all = render(false, { dateofbirth: BORN });
  assert.ok(all.includes(BORN));
  // Kids shows the join date once, in the left card (StudentProfileCard is a
  // stub here), never in the personal details.
  assert.ok(!all.includes(JOINED));
});
check('kids: an empty date of birth shows the no-answer text in its row', () => {
  const withBirth = render(false, { dateofbirth: BORN, contact: 'x' });
  const without = render(false, { dateofbirth: '', contact: 'x' });
  assert.equal(without.filter(s => s === NA).length, withBirth.filter(s => s === NA).length + 1);
});

console.log(`\n${passed} checks passed`);
