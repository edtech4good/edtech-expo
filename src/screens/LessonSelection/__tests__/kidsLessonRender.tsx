/**
 * The kids lesson screen, rendered: the three groups, the activity cards and
 * the footer button.
 *
 * Renders the REAL LessonSelectionScreen, LessonItem and footer over
 * react-native-web (see src/components/ui/__tests__/a11yHarness.ts) with the
 * kids theme and the real useFont and useTypeRole; only the data hooks, router
 * and store are stood in for.
 *
 * Plain script run by `tsx` (package.json `test:kidslesson`). Exits non-zero
 * on the first failure.
 */
import {
  act,
  assert,
  check,
  done,
  extra,
  h,
  render,
  services,
  state,
  THEME,
} from '../../../components/ui/__tests__/a11yHarness';
import type { ReactTestInstance, ReactTestRenderer } from '../../../components/ui/__tests__/a11yHarness';
import kidsTokens from '../../../themes/tokens/kids';

Object.assign(THEME, kidsTokens, {
  breakpoints: { DEFAULT_MIN_WIDTH: 768, SIDEBAR_MIN_WIDTH: 1280 },
  layouts: { ...THEME.layouts, tiny: 4, small: 8, medium: 12, large: 16, xlarge: 24 },
  fontSizes: { ...THEME.fontSizes, h4: 28, h6: 20 },
});

type Status = 'done' | 'inProgress' | 'todo';
const scenario: {
  lesson: any;
  statuses: Record<string, Status>;
  counts: Record<string, number>;
  unsynced: string[];
  picture: string;
  navigated: unknown[];
  selected: unknown[];
} = { lesson: null, statuses: {}, counts: {}, unsynced: [], picture: '', navigated: [], selected: [] };

extra['@/redux/slices'] = {
  ...(extra['@/redux/slices'] as object),
  getSelectedTheme: () => 'kids',
  getSelectedLesson: () => ({ lessonid: 'ls1' }),
  getSelectedCourse: () => ({}),
};
extra['@/utils'] = {
  ...(extra['@/utils'] as object),
  getRemoteResourceUrl: () => scenario.picture,
};
extra['expo-router'] = {
  ...(extra['expo-router'] as object),
  useLocalSearchParams: () => ({ lessonid: 'ls1' }),
  router: { navigate: (to: unknown) => scenario.navigated.push(to), back: () => undefined },
};
Object.assign(services, {
  useFont: require('../../../services/hooks/useFont').default,
  useTypeRole: require('../../../services/hooks/useTypeRole').default,
  useLesson: () => ({
    fetch: () => undefined,
    clear: () => undefined,
    selectModule: async (m: unknown) => scenario.selected.push(m),
    lesson: scenario.lesson,
  }),
  useActivityProgress: () => ({
    statusFor: (id: string) => scenario.statuses[id] ?? 'todo',
    questionCountFor: (id: string) => scenario.counts[id],
    unsyncedFor: (id: string) => scenario.unsynced.includes(id),
  }),
});

const LESSON_NAME = 'រាប់លេខ';
const makeLesson = (over: Record<string, unknown> = {}) => ({
  lessonid: 'ls1',
  lessonorder: 4,
  lessonname: LESSON_NAME,
  textLanguage: { lessonname: 'km' },
  lessonlearnings: [
    { lessonlearningid: 'v1', lessonlearningname: 'វីដេអូ', lessonlearningorder: 1, textLanguage: { lessonlearningname: 'km' } },
  ],
  lessonpractices: [{ lessonpracticeid: 'p1', lessonpracticename: 'លំហាត់', lessonpracticeorder: 1 }],
  lessonquizzes: [{ lessonquizid: 'q1', lessonquizname: 'Check', lessonquizorder: 1 }],
  ...over,
});
const reset = () => {
  state.isCorporate = false;
  state.language = 'en';
  scenario.lesson = makeLesson();
  scenario.statuses = {};
  scenario.counts = { p1: 8 };
  scenario.unsynced = [];
  scenario.picture = '';
  scenario.navigated = [];
  scenario.selected = [];
};

const draw = (): ReactTestRenderer => render(h(require('../LessonSelectionScreen').default));
const hosts = (r: ReactTestRenderer, id: string) =>
  r.root.findAll(n => typeof n.type === 'string' && n.props['data-testid'] === id);
const textOf = (n: ReactTestInstance): string =>
  n.children.map(c => (typeof c === 'string' ? c : textOf(c))).join('');
const flat = (style: unknown): Record<string, any> =>
  Array.isArray(style) ? Object.assign({}, ...style.map(flat)) : ((style as object) ?? {});
const card = (r: ReactTestRenderer, id: string) => {
  const found = r.root.findAll(n => typeof n.type !== 'string' && n.props.testID === id && n.props.accessibilityRole === 'button');
  assert.ok(found.length > 0, `a card "${id}"`);
  return found[0];
};
// The footer's button is the harness's AppButton stand-in: a <button> with no
// test id (the cards are buttons too, and have one).
const footerButtons = (r: ReactTestRenderer) =>
  r.root.findAll(n => n.type === 'button' && n.props['data-testid'] === undefined);
const headings = (r: ReactTestRenderer) =>
  r.root.findAll(n => typeof n.type === 'string' && n.props.role === 'heading').map(textOf);
const pictures = (n: ReactTestInstance) => n.findAll(x => x.type === 'img');
const playDiscs = (n: ReactTestInstance) => n.findAll(x => x.type === 'path' && x.props.d === 'M5 3l12 7-12 7V3z');

/**
 * Presses, waits for the handler (it selects, then navigates) and says where
 * the screen went. The presses run first; the checks over them are synchronous.
 */
const press = async (arrange: () => void, find: (r: ReactTestRenderer) => () => unknown) => {
  reset();
  arrange();
  const run = find(draw());
  await act(async () => {
    await run();
  });
  return { navigated: scenario.navigated, selected: scenario.selected };
};
const pressCard = (id: string) => (r: ReactTestRenderer) => card(r, id).props.onPress;
const pressFooter = (r: ReactTestRenderer) => footerButtons(r)[0].props.onClick;
/** The item pressed and the one route it goes to (these routes take no parameters). */
const opened = (item: unknown, route: string) => ({ selected: [item], navigated: [route] });

(async () => {
const fromVideo = await press(() => undefined, pressCard('activity-row-learning-v1'));
const fromPractice = await press(() => undefined, pressCard('activity-row-practice-p1'));
const fromQuiz = await press(() => undefined, pressCard('activity-row-quiz-q1'));
const fromFooter = await press(() => {
  scenario.statuses = { v1: 'done' };
}, pressFooter);
const { lessonlearnings, lessonpractices, lessonquizzes } = makeLesson();

check('a video card selects the video and opens the video screen', () => {
  assert.deepEqual(fromVideo, opened(lessonlearnings[0], 'home/lessons/1'));
});

check('a practice card selects the practice and opens the practice screen', () => {
  assert.deepEqual(fromPractice, opened(lessonpractices[0], 'home/practices/1'));
});

check('a quiz card selects the quiz and opens the quiz screen', () => {
  assert.deepEqual(fromQuiz, opened(lessonquizzes[0], 'home/quizzes/1'));
});

check('the footer opens the next item', () => {
  assert.deepEqual(fromFooter, opened(lessonpractices[0], 'home/practices/1'));
});

check('loading for the first time: the small spinner in the kids design only', () => {
  reset();
  scenario.lesson = {};
  const r = draw();
  assert.equal(hosts(r, 'lesson-loading').length, 1);
  assert.equal(r.root.findAll(n => typeof n.type === 'string' && n.props.role === 'progressbar').length, 1);
  assert.equal(footerButtons(r).length, 0);
  state.isCorporate = true;
  const corporate = draw();
  assert.equal(corporate.root.findAll(n => typeof n.type === 'string' && n.props.role === 'progressbar').length, 0);
  assert.equal(hosts(corporate, 'lesson-loading').length, 0);
});

check("a practice's name and a quiz's name are set in their own language", () => {
  reset();
  scenario.lesson = makeLesson({
    lessonpractices: [
      { lessonpracticeid: 'p1', lessonpracticename: 'លំហាត់', lessonpracticeorder: 1, textLanguage: { lessonpracticename: 'km' } },
    ],
    lessonquizzes: [
      { lessonquizid: 'q1', lessonquizname: 'តេស្ត', lessonquizorder: 1, textLanguage: { lessonquizname: 'km' } },
    ],
  });
  const r = draw();
  for (const text of ['លំហាត់', 'តេស្ត']) {
    const node = r.root.findAll(n => typeof n.type === 'string' && n.children.length === 1 && n.children[0] === text)[0];
    assert.match(flat(node.props.style).fontFamily, /^NotoSansKhmer/, text);
  }
});

check('every activity card has its inner margin on all four sides, as native works it out', () => {
  reset();
  const r = draw();
  const BaseButton = require('@/components/buttons/BaseButton').default;
  for (const id of ['activity-row-learning-v1', 'activity-row-practice-p1', 'activity-row-quiz-q1']) {
    const button = r.root.findAll(n => n.type === BaseButton && n.props.testID === id)[0];
    // BaseButton's own CSS sets the two axes (0 unless given as props); the
    // tests do not evaluate CSS, so it is laid under the style here.
    const s: Record<string, any> = {
      paddingHorizontal: button.props.paddingHorizontal ?? 0,
      paddingVertical: button.props.paddingVertical ?? 0,
      ...flat(button.props.style),
    };
    // Native: a side wins over its axis, and the axis over the general value.
    const sides = [
      s.paddingLeft ?? s.paddingHorizontal ?? s.padding,
      s.paddingRight ?? s.paddingHorizontal ?? s.padding,
      s.paddingTop ?? s.paddingVertical ?? s.padding,
      s.paddingBottom ?? s.paddingVertical ?? s.padding,
    ];
    assert.deepEqual(sides, Array(4).fill(THEME.layouts.medium), `${id}: left, right, top, bottom`);
  }
});

check('one header for the lesson and one for each group, in order', () => {
  reset();
  assert.deepEqual(headings(draw()), [
    LESSON_NAME,
    'screen.lesson.learningTitle',
    'screen.lesson.practiceTitle',
    'screen.lesson.quizTitle',
  ]);
});

check('the lesson name and a Khmer item name are in the Khmer font in an English interface', () => {
  reset();
  const r = draw();
  for (const text of [LESSON_NAME, 'វីដេអូ']) {
    const node = r.root.findAll(n => typeof n.type === 'string' && n.children.length === 1 && n.children[0] === text)[0];
    assert.match(flat(node.props.style).fontFamily, /^NotoSansKhmer/, text);
  }
});

check('the header shows the lesson number and the counts, without zeros', () => {
  reset();
  scenario.lesson = makeLesson({ lessonquizzes: [] });
  const text = textOf(draw().root);
  assert.ok(text.includes('screen.level.lessonChip{"n":4}'));
  assert.ok(text.includes('screen.lesson.metaVideos{"count":1} · screen.lesson.metaPractices{"count":1}'));
  assert.ok(!text.includes('metaQuizzes'));
});

check('a group with nothing in it has no title', () => {
  reset();
  scenario.lesson = makeLesson({ lessonlearnings: [], lessonquizzes: [] });
  assert.deepEqual(headings(draw()), [LESSON_NAME, 'screen.lesson.practiceTitle']);
});

check('the second line is the question count, left out while unknown, and nothing says 3mn', () => {
  reset();
  const text = textOf(draw().root);
  assert.ok(text.includes('screen.lesson.practiceQuestions{"count":8}'));
  assert.ok(!text.includes('quizQuestions'), 'the quiz count is unknown');
  assert.ok(!text.includes('3mn'));
});

check('only the next item has the pill and the border; labels follow the corporate sentence', () => {
  reset();
  scenario.statuses = { v1: 'done' };
  const r = draw();
  assert.equal(hosts(r, 'cta-pill').length, 1);
  assert.equal(hosts(r, 'activity-row-practice-p1')[0].findAll(n => n.props['data-testid'] === 'cta-pill').length, 1);
  assert.equal(flat(card(r, 'activity-row-practice-p1').props.style).borderWidth, 3);
  assert.equal(flat(card(r, 'activity-row-learning-v1').props.style).borderWidth, 0);
  assert.equal(flat(card(r, 'activity-row-quiz-q1').props.style).borderWidth, 0);
  assert.equal(
    card(r, 'activity-row-practice-p1').props.accessibilityLabel,
    'screen.lesson.stepA11yLabelSingle{"type":"screen.lesson.stepType.practice","i":1,"n":1,"title":"លំហាត់, screen.lesson.practiceQuestions{\\"count\\":8}","status":"cta.start"}',
  );
  assert.equal(card(r, 'activity-row-practice-p1').props.accessibilityHint, 'screen.level.upNextHint');
});

check('the footer is corporate\'s, for the next item', () => {
  reset();
  scenario.statuses = { v1: 'done', p1: 'inProgress' };
  const buttons = footerButtons(draw());
  assert.equal(buttons.length, 1);
  assert.equal(textOf(buttons[0]), 'screen.lesson.footerCta{"verb":"cta.continue","type":"screen.lesson.stepType.practice","i":1}');
});

check('everything done: no footer and no pill; a queued result shows the amber badge', () => {
  reset();
  scenario.statuses = { v1: 'done', p1: 'done', q1: 'done' };
  scenario.unsynced = ['q1'];
  const r = draw();
  assert.equal(footerButtons(r).length, 0);
  assert.equal(hosts(r, 'cta-pill').length, 0);
  assert.equal(hosts(r, 'unsynced-badge').length, 1);
  assert.equal(hosts(r, 'activity-row-quiz-q1')[0].findAll(n => n.props['data-testid'] === 'unsynced-badge').length, 1);
  assert.ok(textOf(hosts(r, 'activity-row-quiz-q1')[0]).includes('screen.lesson.status.unsynced'));
});

check('the play sign is on the video only, with its picture when there is one', () => {
  reset();
  let r = draw();
  assert.equal(playDiscs(hosts(r, 'activity-row-learning-v1')[0]).length, 1);
  assert.equal(playDiscs(r.root).length, 1);
  assert.equal(pictures(r.root).filter(p => p.props.source?.uri === 'https://media.test/l.jpg').length, 0);
  scenario.picture = 'https://media.test/l.jpg';
  r = draw();
  const inVideo = pictures(hosts(r, 'activity-row-learning-v1')[0]);
  assert.equal(inVideo.length, 1);
  assert.equal(inVideo[0].props['aria-hidden'], true, 'the picture is decorative');
  assert.equal(pictures(hosts(r, 'activity-row-practice-p1')[0]).length, 0);
});

check('an item this build cannot play shows its notice and cannot be opened', () => {
  reset();
  scenario.lesson = makeLesson({
    lessonlearnings: [
      { lessonlearningid: 'new', lessonlearningname: 'Pages', lessonlearningorder: 1, lessonlearningtype: 'document' },
    ],
  });
  const r = draw();
  const item = card(r, 'activity-row-learning-new');
  assert.equal(item.props.onPress, undefined);
  assert.equal(item.props.disabled, true);
  assert.deepEqual(item.props.accessibilityState, { disabled: true });
  assert.ok(textOf(hosts(r, 'activity-row-learning-new')[0]).includes('screen.lesson.unsupportedItem'));
  assert.equal(playDiscs(r.root).length, 0);
  assert.equal(hosts(r, 'activity-row-practice-p1')[0].findAll(n => n.props['data-testid'] === 'cta-pill').length, 1, 'the next step skips it');
});

done();
})();
