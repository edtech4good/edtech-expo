/**
 * The kids module screen, rendered: the lesson cards, the module quiz card,
 * the footer button and the header.
 *
 * Renders the REAL LevelSelectionScreen, ProgressCard and footer over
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
  Pass,
  real,
  render,
  RN,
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
  lessons: any[];
  moduleQuiz: null | { questionCount: number; status: Status; bestPercentage?: number; unsynced: boolean };
  loadedFor: string | undefined;
  unsynced: string[];
  certificate: boolean;
  navigated: unknown[];
  selected: string[];
} = { lessons: [], moduleQuiz: null, loadedFor: 'L1', unsynced: [], certificate: false, navigated: [], selected: [] };

const lesson = (n: number, completed = false, name = `មេរៀន ${n}`) => ({
  lessonid: `ls${n}`,
  lessonname: name,
  lessondescription: 'ពាក្យថ្មី។',
  lessonorder: n,
  completed,
  textLanguage: { lessonname: 'km', lessondescription: 'km' },
});

extra['@/redux/slices'] = {
  ...(extra['@/redux/slices'] as object),
  getSelectedTheme: () => 'kids',
};
extra['@/utils'] = {
  ...(extra['@/utils'] as object),
  KeyExtractorHelper: (_: unknown, i: number) => String(i),
};
extra['@/screens/MyProgress/awards/awardsLogic'] = {
  __esModule: true,
  certificateOnLevel: () => scenario.certificate,
  overviewNeedsRecognition: () => false,
};
extra['expo-router'] = {
  ...(extra['expo-router'] as object),
  router: { navigate: (to: unknown) => scenario.navigated.push(to), back: () => undefined },
};
const base = extra['@/components'] as any;
const ProgressCard = real('../../../components/ProgressCard');
extra['@/components'] = new Proxy(base, {
  get: (target, name: string) => (name === 'ProgressCard' ? ProgressCard : name === 'ProgressBar' ? Pass : target[name]),
});
Object.assign(services, {
  useFont: require('../../../services/hooks/useFont').default,
  useTypeRole: require('../../../services/hooks/useTypeRole').default,
  useLevel: () => ({
    fetch: () => undefined,
    clear: () => undefined,
    selectLesson: async (l: { lessonid: string }) => scenario.selected.push(l.lessonid),
    lessons: scenario.lessons,
    lessonsLoadedFor: scenario.loadedFor,
  }),
  useLevelSteps: () => ({
    stepsFor: () => undefined,
    lessonQuizUnsyncedFor: (id: string) => scenario.unsynced.includes(id),
    moduleQuiz: scenario.moduleQuiz,
  }),
});

const NAME = 'កម្រិតទី២';
const reset = () => {
  state.isCorporate = false;
  state.language = 'en';
  state.levelHeader = {
    unit: { levelname: NAME, leveldescription: 'ប្រយោគខ្លីៗ', textLanguage: { levelname: 'km', leveldescription: 'km' } },
    gradeName: 'Grade A',
  };
  scenario.lessons = [lesson(2), lesson(1, true), lesson(3)];
  scenario.moduleQuiz = { questionCount: 3, status: 'todo', unsynced: false };
  scenario.loadedFor = 'L1';
  scenario.unsynced = [];
  scenario.certificate = false;
  scenario.navigated = [];
  scenario.selected = [];
};

const draw = (): ReactTestRenderer => render(h(require('../LevelSelectionScreen').default));
/** A host node's test id: react-native-web writes data-testid, the svg stand-in keeps testID. */
const idOf = (n: ReactTestInstance): string =>
  typeof n.type !== 'string' ? '' : n.props['data-testid'] ?? (n.type === 'svg' ? n.props.testID ?? '' : '');
const hosts = (r: ReactTestRenderer, id: string) => r.root.findAll(n => idOf(n) === id);
const textOf = (n: ReactTestInstance): string =>
  n.children.map(c => (typeof c === 'string' ? c : textOf(c))).join('');
const allText = (r: ReactTestRenderer) => textOf(r.root);
const flat = (style: unknown): Record<string, any> =>
  Array.isArray(style) ? Object.assign({}, ...style.map(flat)) : ((style as object) ?? {});
/** The pressable card with this test id. */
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
const fontOf = (r: ReactTestRenderer, text: string) => {
  const nodes = r.root.findAll(n => typeof n.type === 'string' && n.children.length === 1 && n.children[0] === text);
  assert.equal(nodes.length, 1, `one node showing "${text}"`);
  return flat(nodes[0].props.style).fontFamily as string;
};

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
const toLesson = (id: string) => ({ pathname: '/home/lessons', params: { lessonid: id } });
const toModuleQuiz = { pathname: '/home/quizzes/1', params: { kind: 'level', levelid: 'L1' } };
const pressCard = (id: string) => (r: ReactTestRenderer) => card(r, id).props.onPress;
const pressFooter = (r: ReactTestRenderer) => footerButtons(r)[0].props.onClick;
const allDone = () => {
  scenario.lessons = [lesson(1, true)];
};

(async () => {
const fromLessonCard = await press(() => undefined, pressCard('lesson-row-ls3'));
const fromQuizCard = await press(() => undefined, pressCard('module-quiz-row'));
const fromLessonFooter = await press(() => undefined, pressFooter);
const fromQuizFooter = await press(allDone, pressFooter);

check('a lesson card selects its lesson and opens it', () => {
  assert.deepEqual(fromLessonCard, { selected: ['ls3'], navigated: [toLesson('ls3')] });
});

check('the module quiz card opens the module quiz', () => {
  assert.deepEqual(fromQuizCard, { selected: [], navigated: [toModuleQuiz] });
});

check('the footer opens the next lesson', () => {
  assert.deepEqual(fromLessonFooter, { selected: ['ls2'], navigated: [toLesson('ls2')] });
});

check('with every lesson done the footer opens the module quiz', () => {
  assert.deepEqual(fromQuizFooter, { selected: [], navigated: [toModuleQuiz] });
});

check('the module name is the one header, set in the Khmer font in an English interface', () => {
  reset();
  const r = draw();
  assert.deepEqual(headings(r), [NAME]);
  assert.match(fontOf(r, NAME), /^NotoSansKhmer/);
  assert.match(fontOf(r, 'មេរៀន 2'), /^NotoSansKhmer/);
});

check('the header has no width cap: it is as wide as the row of cards', () => {
  reset();
  const r = draw();
  let node: ReactTestInstance | null = r.root.findAll(
    n => typeof n.type === 'string' && n.props.role === 'heading',
  )[0];
  let seen = 0;
  while (node && node.type !== RN.FlatList) {
    if (typeof node.type === 'string') {
      seen += 1;
      assert.equal(flat(node.props.style).maxWidth, undefined);
    }
    node = node.parent;
  }
  assert.ok(seen > 1 && node, 'walked from the title up to the list');
});

check("a lesson's description is set in its own language", () => {
  reset();
  scenario.lessons = [
    { ...lesson(1), lessondescription: 'ពិពណ៌នាមួយ' },
    { ...lesson(2), lessondescription: 'Plain words.', textLanguage: {} },
  ];
  const r = draw();
  assert.match(fontOf(r, 'ពិពណ៌នាមួយ'), /^NotoSansKhmer/);
  assert.doesNotMatch(fontOf(r, 'Plain words.'), /^NotoSansKhmer/);
});

check('the header counts lessons and shows the percent; the certificate wording when the module has one', () => {
  reset();
  assert.ok(allText(draw()).includes('screen.library.lessonsProgress{"done":1,"total":3}'));
  assert.ok(allText(draw()).includes('33%'));
  scenario.certificate = true;
  assert.ok(allText(draw()).includes('screen.level.progressWithCertificate{"done":1,"total":3}'));
});

check('lesson cards in lesson order; only the next one has the pill, the border and the hint', () => {
  reset();
  const r = draw();
  const ids = r.root
    .findAll(n => typeof n.type === 'string' && /^lesson-row-/.test(n.props['data-testid'] ?? ''))
    .map(n => n.props['data-testid']);
  assert.deepEqual(ids, ['lesson-row-ls1', 'lesson-row-ls2', 'lesson-row-ls3']);
  assert.equal(hosts(r, 'cta-pill').length, 1);
  assert.equal(hosts(r, 'lesson-row-ls2')[0].findAll(n => n.props['data-testid'] === 'cta-pill').length, 1);
  for (const [id, width] of [['ls1', 0], ['ls2', 3], ['ls3', 0]] as const) {
    const c = card(r, `lesson-row-${id}`);
    assert.equal(flat(c.props.style).borderWidth, width, `${id} border`);
    assert.equal(c.props.accessibilityHint, width ? 'screen.level.upNextHint' : undefined);
  }
  assert.equal(flat(card(r, 'lesson-row-ls2').props.style).borderColor, kidsTokens.colors.primary);
  assert.equal(hosts(r, 'status-icon-upNext').length, 1);
  assert.equal(hosts(r, 'status-icon-done').length, 1);
  assert.ok(!allText(r).includes('%}') && !allText(r).includes('progressLabel'), 'no old progress line');
});

check('a card speaks one sentence: number, name, status or pill, step states, description', () => {
  reset();
  const r = draw();
  assert.equal(
    card(r, 'lesson-row-ls2').props.accessibilityLabel,
    'screen.level.lessonChip{"n":2}, មេរៀន 2, cta.start, screen.level.stepFormat{"step":"screen.lesson.learningTitle","state":"screen.level.stepState.current"}, ' +
      'screen.level.stepFormat{"step":"screen.lesson.practiceTitle","state":"screen.level.stepState.todo"}, ' +
      'screen.level.stepFormat{"step":"screen.lesson.quizTitle","state":"screen.level.stepState.todo"}, ពាក្យថ្មី',
  );
  assert.ok(card(r, 'lesson-row-ls1').props.accessibilityLabel.includes('screen.level.lessonRowStatus.done'));
});

check('the step marks differ by shape: done, started and not started are three icons', () => {
  reset();
  scenario.lessons = [lesson(1, true), { ...lesson(2), progress: 30 }];
  const r = draw();
  const marks = (id: string) =>
    hosts(r, id)[0]
      .findAll(n => /^step-mark-/.test(idOf(n)))
      .map(idOf);
  assert.deepEqual(marks('lesson-row-ls2'), ['step-mark-learning-done', 'step-mark-practice-current', 'step-mark-quiz-todo']);
});

check('the footer is the next lesson, on screen outside the list', () => {
  reset();
  const r = draw();
  const buttons = footerButtons(r);
  assert.equal(buttons.length, 1);
  assert.equal(textOf(buttons[0]), 'cta.startLesson{"n":2}');
  assert.equal(hosts(r, 'kids-footer').length, 1);
  const list = r.root.findAll(n => n.type === RN.FlatList)[0];
  assert.equal(list.findAll(n => n.type === 'button' && n.props['data-testid'] === undefined).length, 0, 'the button is not in the list');
});

check('the module quiz card shows only with a quiz, after the lessons, as wide as a lesson card', () => {
  reset();
  scenario.moduleQuiz = null;
  assert.equal(hosts(draw(), 'module-quiz-row').length, 0);
  reset();
  const r = draw();
  assert.equal(hosts(r, 'module-quiz-row').length, 1);
  const ids = r.root
    .findAll(n => typeof n.type === 'string' && /^(lesson-row-ls|module-quiz-row)/.test(n.props['data-testid'] ?? ''))
    .map(n => n.props['data-testid']);
  assert.equal(ids[ids.length - 1], 'module-quiz-row');
  const quizCard = card(r, 'module-quiz-row');
  assert.equal(
    quizCard.props.accessibilityLabel,
    'screen.level.moduleQuiz.chip, screen.level.moduleQuiz.questions{"count":3}, screen.level.moduleQuiz.status.todo{"pass":80}',
  );
  assert.equal(
    flat(quizCard.props.style).width,
    flat(card(r, 'lesson-row-ls1').props.style).width,
    'the same width as a lesson card',
  );
});

check('every lesson done: the quiz card is next and the footer starts the quiz', () => {
  reset();
  scenario.lessons = [lesson(1, true)];
  scenario.moduleQuiz = { questionCount: 3, status: 'inProgress', bestPercentage: 40, unsynced: false };
  const r = draw();
  const quizCard = card(r, 'module-quiz-row');
  assert.equal(flat(quizCard.props.style).borderWidth, 3);
  assert.equal(hosts(r, 'cta-pill').length, 1);
  assert.ok(quizCard.props.accessibilityLabel.includes(', cta.continue, '));
  const button = footerButtons(r)[0];
  assert.equal(textOf(button), 'cta.startModuleQuiz');
});

check('everything done: no footer and no pill', () => {
  reset();
  scenario.lessons = [lesson(1, true)];
  scenario.moduleQuiz = { questionCount: 3, status: 'done', bestPercentage: 90, unsynced: false };
  const r = draw();
  assert.equal(footerButtons(r).length, 0);
  assert.equal(hosts(r, 'kids-footer').length, 0);
  assert.equal(hosts(r, 'cta-pill').length, 0);
});

check('done on the device and not sent: the amber badge on that card only', () => {
  reset();
  scenario.lessons = [lesson(1, true), lesson(2, true)];
  scenario.moduleQuiz = { questionCount: 3, status: 'done', bestPercentage: 90, unsynced: true };
  scenario.unsynced = ['ls2'];
  const r = draw();
  const badges = (id: string) => hosts(r, id)[0].findAll(n => n.props['data-testid'] === 'unsynced-badge').length;
  assert.equal(badges('lesson-row-ls1'), 0);
  assert.equal(badges('lesson-row-ls2'), 1);
  assert.equal(badges('module-quiz-row'), 1);
});

check('lessons not known: the spinner, no count, no quiz card and no footer', () => {
  reset();
  scenario.lessons = [];
  scenario.loadedFor = undefined;
  const r = draw();
  assert.equal(hosts(r, 'level-lessons-loading').length, 1);
  assert.ok(!allText(r).includes('lessonsProgress'), 'no count');
  assert.equal(hosts(r, 'module-quiz-row').length, 0);
  assert.equal(footerButtons(r).length, 0);
});

check('a module with no lessons never reads "0 of 0"', () => {
  reset();
  scenario.lessons = [];
  scenario.moduleQuiz = null;
  const r = draw();
  assert.equal(hosts(r, 'level-lessons-loading').length, 0);
  assert.ok(!allText(r).includes('lessonsProgress'), 'no count');
  assert.ok(!allText(r).includes('0%'), 'no percent');
});

done();
})();
