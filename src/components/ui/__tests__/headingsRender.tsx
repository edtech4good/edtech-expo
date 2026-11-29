/**
 * Headings and duplicate titles, rendered (F-15, F-09).
 *
 *  1. H1 / H2 take an opt-in `heading` prop: they are also used for counts,
 *     option text and numbers, so they are NOT headings by default.
 *  2. The corporate screen titles carry the header role: Profile (the name),
 *     Home (the greeting name), Level Detail, Login, Result (headline).
 *  3. The in-page eyebrows that repeat the stack header's title (Profile,
 *     Result) are hidden from screen readers and stay in the tree (visible).
 *
 * Renders the REAL screens and components with only their data hooks and layout
 * shells replaced (see a11yHarness.ts). A heading shows up as role="heading" on the host node, a
 * hidden node as aria-hidden, which is what react-native-web draws for
 * accessibilityRole="header" and aria-hidden.
 *
 * Plain script run by `tsx` (package.json `test:headings`). Exits non-zero on
 * the first failure.
 */
import { check, done, h, hostWithText, isHeading, isHidden, render, assert } from './a11yHarness';
import type { ReactTestRenderer } from './a11yHarness';

/** Every host node whose only child is exactly `text`. */
const hostsWithText = (r: ReactTestRenderer, text: string) =>
  r.root.findAll(n => typeof n.type === 'string' && n.children.length === 1 && n.children[0] === text);

// ------------------------------------------------------------------ 1. H1 / H2
for (const name of ['H1', 'H2'] as const) {
  const Heading = () => require(`../../texts/${name}`).default;
  check(`${name} is not a heading unless it opts in`, () => {
    const r = render(h(Heading(), null, 'count 7'));
    assert.equal(isHeading(hostWithText(r, 'count 7')), false);
  });
  check(`${name} with heading is a heading`, () => {
    const r = render(h(Heading(), { heading: true }, 'A title'));
    assert.equal(isHeading(hostWithText(r, 'A title')), true);
  });
}

// ------------------------------------------------------------------ 2/3. Profile
const PROFILE_NAME = 'Ann Lee';
check('Profile: the learner name is a heading', () => {
  const r = render(h(require('../../../screens/StudentProfile/StudentProfileScreen').default));
  assert.equal(isHeading(hostWithText(r, PROFILE_NAME)), true);
});
check('Profile: the "Profile" eyebrow is hidden from screen readers but still drawn', () => {
  const r = render(h(require('../../../screens/StudentProfile/StudentProfileScreen').default));
  const eyebrow = hostWithText(r, 'screen.profile.header');
  assert.equal(isHidden(eyebrow), true);
  // Other eyebrows on the screen are not hidden (the fix is scoped to the duplicate).
  assert.equal(isHidden(hostWithText(r, 'screen.profile.personalDetailTitle')), false);
});

// ------------------------------------------------------------------ Home
check('Home: the greeting name is a heading', () => {
  const r = render(h(require('../../../screens/SubjectSelection/SubjectSelectionScreen').default));
  assert.equal(isHeading(hostWithText(r, PROFILE_NAME)), true);
});

// ------------------------------------------------------------------ Level Detail
check('Level Detail: the level name title is a heading (the chip with the same text is not)', () => {
  const r = render(h(require('../../../screens/LevelSelection/LevelSelectionScreen').default));
  const same = hostsWithText(r, 'Level One');
  assert.equal(same.length, 2, 'the chip and the title');
  assert.equal(same.filter(isHeading).length, 1);
});

// ------------------------------------------------------------------ Login
check('Login: the welcome title is a heading', () => {
  const r = render(h(require('../../../screens/Login/LoginScreen').default));
  assert.equal(isHeading(hostWithText(r, 'screen.login.welcomeTitle')), true);
  assert.equal(isHeading(hostWithText(r, 'screen.login.welcomeSubtitle')), false);
});

// ------------------------------------------------------------------ Result
const resultProps = { band: 'passed', score: 4, maxScore: 5, percentage: 80, metaLine: 'x', onFinish: () => undefined };
check('Result: the headline is a heading', () => {
  const r = render(h(require('../../../screens/Result/CorporateResult').default, resultProps));
  assert.equal(isHeading(hostWithText(r, 'corporate.result.passedTitle')), true);
});
check('Result: the "Result" eyebrow is hidden from screen readers but still drawn', () => {
  const r = render(h(require('../../../screens/Result/CorporateResult').default, resultProps));
  assert.equal(isHidden(hostWithText(r, 'screen.result.header')), true);
});

done();
