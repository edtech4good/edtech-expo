/**
 * The corporate Home header, rendered (A-14, D-13):
 *  - the greeting follows the device's local time (11:59, 12:00, 17:59, 18:00);
 *  - "All curricula" is a heading, and the only one the screen adds;
 *  - the avatar (the learner's initials) is hidden from screen readers;
 *  - the bell, the category chips and the continue row draw nothing;
 *  - the stack bar draws no "Subjects" title on corporate (the title option
 *    stays set), and the kids edition keeps it.
 *
 * Renders the REAL screen and stack layout (see ../../../components/ui/__tests__/a11yHarness.ts).
 *
 * Plain script run by `tsx` (package.json `test:homeheader`). Exits non-zero on
 * the first failure.
 */
import { assert, check, done, extra, h, hostWithText, isHeading, isHidden, render, services, state } from '../../../components/ui/__tests__/a11yHarness';
import type { ReactTestRenderer } from '../../../components/ui/__tests__/a11yHarness';

// What a mounted slot looks like, so "absent" can be seen.
extra['./HomeHeaderSlots'] = {
  __esModule: true,
  HomeBellSlot: () => h('slot', { name: 'bell' }),
  HomeCategoryChipsSlot: () => h('slot', { name: 'chips' }),
  HomeContinueLearningSlot: () => h('slot', { name: 'continue' }),
};
const Screen = () => require('../SubjectSelectionScreen').default;
const slots = (r: ReactTestRenderer) => r.root.findAll(n => n.type === ('slot' as any));

// A fixed local time for `new Date()`.
const RealDate = Date;
function atTime(hour: number, minute: number) {
  const fixed = new RealDate(2026, 10, 29, hour, minute);
  (globalThis as any).Date = class extends RealDate {
    constructor(...args: any[]) {
      super(...((args.length ? args : [fixed.getTime()]) as [any]));
    }
  };
}
const restoreTime = () => ((globalThis as any).Date = RealDate);

const GREETINGS: Array<[number, number, string]> = [
  [11, 59, 'screen.subject.greeting'],
  [12, 0, 'screen.subject.greetingAfternoon'],
  [17, 59, 'screen.subject.greetingAfternoon'],
  [18, 0, 'screen.subject.greetingEvening'],
];
for (const [hour, minute, key] of GREETINGS) {
  check(`Home greeting at ${hour}:${String(minute).padStart(2, '0')} is ${key}`, () => {
    state.isCorporate = true;
    atTime(hour, minute);
    try {
      const r = render(h(Screen()));
      hostWithText(r, key);
      for (const other of ['screen.subject.greeting', 'screen.subject.greetingAfternoon', 'screen.subject.greetingEvening']) {
        if (other === key) continue;
        assert.equal(r.root.findAll(n => typeof n.type === 'string' && n.children[0] === other).length, 0, `${other} must not show`);
      }
    } finally {
      restoreTime();
    }
  });
}

check('Home: "All curricula" is a heading, and the greeting name is not', () => {
  state.isCorporate = true;
  const r = render(h(Screen()));
  assert.equal(isHeading(hostWithText(r, 'screen.subject.allCurricula')), true);
  assert.equal(isHeading(hostWithText(r, 'Ann Lee')), false);
  assert.equal(r.root.findAll(n => typeof n.type === 'string' && isHeading(n)).length, 1, 'one heading');
});

check('Home: the avatar shows the initials and is hidden from screen readers', () => {
  state.isCorporate = true;
  const r = render(h(Screen()));
  const avatar = r.root.findAll(n => typeof n.type === 'string' && n.props['data-testid'] === 'home-avatar');
  assert.equal(avatar.length, 1);
  assert.equal(isHidden(avatar[0]), true);
  const hidden = r.root.findAll(n => n.props.testID === 'home-avatar' && n.props.importantForAccessibility === 'no-hide-descendants');
  assert.ok(hidden.length > 0, 'importantForAccessibility is set for Android');
  assert.equal(hostWithText(r, 'AL') !== undefined, true);
});

check('Home: with no name there is no avatar (no empty disc)', () => {
  state.isCorporate = true;
  const saved = state.profile;
  state.profile = {};
  try {
    const r = render(h(Screen()));
    assert.equal(r.root.findAll(n => n.props.testID === 'home-avatar').length, 0);
  } finally {
    state.profile = saved;
  }
});

check('Home: the bell, the category chips and the continue row draw nothing', () => {
  state.isCorporate = true;
  const r = render(h(Screen()));
  assert.equal(slots(r).length, 0);
});

// ------------------------------------------------------------------ the stack bar
check('the corporate stack bar has no "Subjects" title text; the title option stays', () => {
  const seen: Array<{ name: string; options: any }> = [];
  const Stack: any = ({ children }: any) => children;
  Stack.Screen = (p: any) => (seen.push({ name: p.name, options: p.options }), null);
  extra['expo-router'] = { ...(extra['expo-router'] as object), Stack, router: { navigate: () => undefined } };
  extra['@/redux/slices'] = { ...(extra['@/redux/slices'] as object), getResourcePath: () => 'media' };
  Object.assign(services, { useNavShell: () => ({ isDrawer: false }) });
  const Layout = require('../../../../app/(app)/(home)/home/_layout').default;
  const subjects = (corporate: boolean) => {
    state.isCorporate = corporate;
    seen.length = 0;
    render(h(Layout));
    return seen.find(s => s.name === 'subjects')!.options;
  };
  const corporate = subjects(true);
  assert.equal(corporate.title, 'screen.subject.header', 'the title option stays set');
  assert.equal(typeof corporate.headerTitle, 'function');
  assert.equal(corporate.headerTitle(), null, 'and draws nothing');
  const kids = subjects(false);
  assert.equal(kids.title, 'screen.subject.header');
  assert.equal(kids.headerTitle, undefined, 'kids keep the stock title');
});

done();
