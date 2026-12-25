/**
 * Decorative images are hidden from screen readers (F-17); meaningful ones are
 * not.
 *
 * Decorative: the brand logo, a thumbnail or illustration next to a title that
 * says the same thing, the avatar inside an already labelled button, a screen
 * background, a result popup's mascot (the popup's text says the result).
 * Hidden with `DECORATIVE_IMAGE` (accessible=false, importantForAccessibility
 * "no", accessibilityElementsHidden, aria-hidden): invisible on Android today,
 * read on iOS. Kids-only pictures are not touched (the result popup's mascot is
 * drawn in the kids edition only).
 *
 * Meaningful, NOT hidden (the question audio button also gets its name here): question and option pictures (OptionImage carries the
 * option's label), and the glyph on a button that has no other face (the
 * video bar's play, rewind and forward buttons are labelled by the button
 * around them).
 *
 * Renders the REAL screens and components (see a11yHarness.ts); every image is
 * an <img> host node that keeps the props it was given.
 *
 * Plain script run by `tsx` (package.json `test:decorative`). Exits non-zero on
 * the first failure.
 */
import { assert, check, done, extra, h, render, services, state } from './a11yHarness';
import type { ReactTestInstance, ReactTestRenderer } from './a11yHarness';

// Fonts, asset registries and the nav-only hooks, as stand-ins.
extra['@expo/vector-icons'] = {
  __esModule: true,
  MaterialIcons: (p: any) => h('icon', p),
  MaterialCommunityIcons: (p: any) => h('icon', p),
};
const images = { __esModule: true, Images: new Proxy({}, { get: () => ({ uri: 'asset.png' }) }) };
extra['@/assets_edtech'] = images;
Object.assign(services, {
  useAuth: () => ({ profile: { schooluserrole: 4, studentfirstname: 'Ann' }, logout: () => undefined }),
  useSyncContent: () => ({ downloadContentFromRpi: () => undefined }),
});

const imgs = (r: ReactTestRenderer): ReactTestInstance[] => r.root.findAllByType('img' as any);
const isDecorative = (n: ReactTestInstance) =>
  n.props.accessible === false &&
  n.props.importantForAccessibility === 'no' &&
  n.props.accessibilityElementsHidden === true &&
  n.props['aria-hidden'] === true;

/** Every image the component draws is decorative, and there is at least `min` of them. */
function allDecorative(r: ReactTestRenderer, min: number) {
  const found = imgs(r);
  assert.ok(found.length >= min, `expected at least ${min} image(s), found ${found.length}`);
  found.forEach((n, i) => assert.ok(isDecorative(n), `image ${i} (${JSON.stringify(n.props.source)}) is not hidden`));
}

const src = { uri: 'https://media.test/thumb.jpg' };

check('Login (corporate): the logo is hidden', () => {
  state.isCorporate = true;
  allDecorative(render(h(require('../../../screens/Login/LoginScreen').default)), 1);
});
check('Level Detail: the illustration is hidden', () => {
  state.isCorporate = true;
  allDecorative(render(h(require('../../../screens/LevelSelection/LevelSelectionScreen').default)), 1);
});
check('Nav rail: the logo and the avatar are hidden', () => {
  allDecorative(render(h(require('../NavRail').default, { state: { index: 0, routes: [{ name: 'home' }] } })), 2);
});
check('Nav sidebar: the logo is hidden', () => {
  const { NavSidebarView } = require('../NavSidebar');
  allDecorative(render(h(NavSidebarView, { items: [], studentName: 'Ann Lee', onProfilePress: () => undefined, onLogout: () => undefined })), 1);
});
check('Curriculum card: the thumbnail is hidden', () => {
  allDecorative(render(h(require('../CurriculumCard').default, { title: 'Course', imageSource: src })), 1);
});
check('Lesson step row: the video thumbnail is hidden', () => {
  allDecorative(
    render(
      h(require('../LessonStepRow').default, {
        type: 'learning',
        eyebrow: 'LEARNING',
        title: 'A video',
        statusText: 'Not started',
        status: 'todo',
        isNext: false,
        imageSource: src,
      }),
    ),
    1,
  );
});
check('Continue learning row: the thumbnail is hidden', () => {
  allDecorative(render(h(require('../ContinueLearningRow').default, { title: 'Lesson', imageSource: src })), 1);
});
check('Screen background image is hidden', () => {
  allDecorative(render(h(require('../../DefaultBackgroundImage').default)), 1);
});
check('Screen background: the picture sits in a box that clips it and fills its parent', () => {
  const r = render(h(require('../../DefaultBackgroundImage').default));
  const boxes = r.root.findAll(n => n.props.style && n.props.style.overflow === 'hidden');
  assert.ok(boxes.length >= 1, 'no clipping box');
  const s = boxes[0].props.style;
  assert.deepEqual([s.position, s.top, s.right, s.bottom, s.left, s.overflow], ['absolute', 0, 0, 0, 0, 'hidden']);
  assert.equal(boxes[0].findAllByType('img' as any).length, 1, 'the picture is not inside the clipping box');
});
check('Start screen (corporate): the logo is hidden', () => {
  state.isCorporate = true;
  allDecorative(render(h(require('../../../screens/Start/StartScreen').default)), 1);
});

// ------------------------------------------------------------------ not hidden
check('an option picture (OptionImage) is NOT hidden', () => {
  const r = render(h(require('../../practices/OptionImage').default, { source: 'https://media.test/apple.jpg', label: 'A red apple', style: { width: 80, height: 80 } }));
  const found = imgs(r);
  assert.equal(found.length, 1);
  assert.equal(isDecorative(found[0]), false);
  assert.notEqual(found[0].props.accessible, false);
  assert.notEqual(found[0].props['aria-hidden'], true);
});

check('the question audio button (PracticeFile) is a named button, and its glyph is not hidden', () => {
  const PracticeFile = require('../../practices/PracticeFile').default;
  const r = render(h(PracticeFile, { id: 'q1', file: { filename: 'q.mp3', filetype: 2 } }));
  const button = r.root.findAll(n => typeof n.type === 'string' && n.props.role === 'button')[0];
  assert.ok(button, 'a button node');
  assert.equal(button.props['aria-label'], 'kit.audio.listenA11y');
  const found = imgs(r);
  assert.equal(found.length, 1);
  assert.equal(isDecorative(found[0]), false);
});

done();
