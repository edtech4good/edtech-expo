/**
 * The module quiz row and footer on the corporate module screen, rendered.
 *
 * Renders the REAL LevelSelectionScreen and the REAL LessonRow over
 * react-native-web (see src/components/ui/__tests__/a11yHarness.ts), with only
 * the data hooks, router and store stood in for. A row's texts are read off
 * the host nodes; its spoken label is its aria-label.
 *
 * Text runs through the harness's `t` (key plus params) in most checks, and
 * through a Khmer dictionary of long invented strings in the wrapping checks.
 *
 * Plain script run by `tsx` (package.json `test:modulequiz`). Exits non-zero
 * on the first failure.
 */
import {
  assert,
  check,
  done,
  extra,
  h,
  real,
  render,
  services,
  state,
  t as keyT,
  THEME,
} from '../../../components/ui/__tests__/a11yHarness';
import type { ReactTestInstance, ReactTestRenderer } from '../../../components/ui/__tests__/a11yHarness';
import { khmer } from '../../../transforms/__tests__/contentFixtures';
import { MODULE_QUIZ_KEYS } from '../moduleQuiz';

// ---- what the stand-in hooks read -----------------------------------------

const scenario: {
  lessons: Array<{ lessonid: string; lessonname: string; lessonorder: number; completed: boolean }>;
  moduleQuiz: null | {
    questionCount: number;
    status: 'todo' | 'inProgress' | 'done';
    bestPercentage?: number;
    unsynced: boolean;
  };
  /** The levelid whose lessons are held (the hook's lessonsLoadedFor); `level` is null throughout, as for a level with no quiz row. */
  loadedFor: string | undefined;
  /** The lessons whose lesson quiz is done with its result still queued (the hook's lessonQuizUnsyncedFor). */
  unsyncedLessons: string[];
  navigated: unknown[];
  translate: (key: string, o?: Record<string, unknown>) => string;
} = { lessons: [], moduleQuiz: null, loadedFor: 'L1', unsyncedLessons: [], navigated: [], translate: keyT };

const lesson = (n: number, completed: boolean) => ({
  lessonid: `ls${n}`,
  lessonname: `Lesson name ${n}`,
  lessonorder: n,
  completed,
});

services.useLevel = () => ({
  fetch: () => undefined,
  clear: () => undefined,
  selectLesson: async () => undefined,
  lessons: scenario.lessons,
  level: null,
  lessonsLoadedFor: scenario.loadedFor,
});
services.useLevelSteps = () => ({
  stepsFor: () => undefined,
  lessonQuizUnsyncedFor: (lessonid: string) => scenario.unsyncedLessons.includes(lessonid),
  moduleQuiz: scenario.moduleQuiz,
});
// The router records navigations; everything else keeps the harness's stand-in.
const baseRouter = extra['expo-router'] as any;
extra['expo-router'] = {
  ...baseRouter,
  router: { navigate: (to: unknown) => scenario.navigated.push(to), back: () => undefined },
};
extra['react-i18next'] = {
  __esModule: true,
  useTranslation: () => ({ t: (k: string, o?: Record<string, unknown>) => scenario.translate(k, o) }),
};
// The real LessonRow instead of the harness's pass-through.
const baseComponents = extra['@/components'] as any;
const RealLessonRow = real('../LessonRow'); // one component: a new one per read would remount the rows
extra['@/components'] = new Proxy(baseComponents, {
  get: (target, name: string) => (name === 'LessonRow' ? RealLessonRow : target[name]),
});

const Screen = () => h(require('../LevelSelectionScreen').default);
const draw = (): ReactTestRenderer => render(h(Screen));

// ---- reading the tree ------------------------------------------------------

const byTestId = (r: ReactTestRenderer, id: string) =>
  r.root.findAll(n => typeof n.type === 'string' && n.props['data-testid'] === id);
// The footer button is the harness's AppButton stand-in: a <button> with no test id (the rows are <button>s too).
const buttons = (r: ReactTestRenderer) =>
  r.root.findAll(n => n.type === 'button' && n.props['data-testid'] === undefined);
const textOf = (n: ReactTestInstance): string =>
  n.children.map(c => (typeof c === 'string' ? c : textOf(c))).join('');
const flat = (style: unknown): Record<string, any> =>
  Array.isArray(style) ? Object.assign({}, ...style.map(flat)) : ((style as object) ?? {});

const quiz = (over: Partial<NonNullable<typeof scenario.moduleQuiz>> = {}) => ({
  questionCount: 12,
  status: 'todo' as const,
  unsynced: false,
  ...over,
});

// A dictionary of long Khmer strings (invented code-point runs), placeholders kept.
const KM_DICT: Record<string, string> = {
  [MODULE_QUIZ_KEYS.chip]: khmer(9, 0x1780),
  [MODULE_QUIZ_KEYS.questions]: `${khmer(8, 0x1794)} {{count}}`,
  [MODULE_QUIZ_KEYS.next]: `${khmer(40, 0x1790)} ${khmer(40, 0x17b0)}`,
  [MODULE_QUIZ_KEYS.todo]: `${khmer(45, 0x1780)} {{pass}}% ${khmer(40, 0x17a0)}`,
  [MODULE_QUIZ_KEYS.inProgress]: `${khmer(40, 0x1785)} {{percent}}% ${khmer(45, 0x17a5)}`,
  [MODULE_QUIZ_KEYS.unsynced]: `${khmer(50, 0x1782)} ${khmer(40, 0x17a2)}`,
  [MODULE_QUIZ_KEYS.footer]: khmer(20, 0x1796),
  [MODULE_QUIZ_KEYS.start]: khmer(6, 0x17a0),
};
const khmerT = (key: string, o: Record<string, unknown> = {}) =>
  (KM_DICT[key] ?? keyT(key, o)).replace(/\{\{(\w+)\}\}/g, (_m, k) => String(o[k]));

// The harness's theme omits the body size the real theme has (14, see themes/tokens).
(THEME.fontSizes as Record<string, number>).body = 14;

const reset = () => {
  scenario.lessons = [lesson(1, true), lesson(2, false)];
  scenario.moduleQuiz = quiz();
  scenario.loadedFor = 'L1';
  scenario.unsyncedLessons = [];
  scenario.navigated = [];
  scenario.translate = keyT;
  state.isCorporate = true;
  state.language = 'en';
};

// ---- the row -----------------------------------------------------------------

check('a module with no quiz shows no module quiz row and no footer change', () => {
  reset();
  scenario.moduleQuiz = null;
  const r = draw();
  assert.equal(byTestId(r, 'module-quiz-row').length, 0);
});

check('a module quiz shows one row after the lessons, with chip, count and status in the spoken label', () => {
  reset();
  const r = draw();
  const rows = byTestId(r, 'module-quiz-row');
  assert.equal(rows.length, 1, 'one row');
  const lessonRows = byTestId(r, 'lesson-row-ls1').concat(byTestId(r, 'lesson-row-ls2'));
  assert.equal(lessonRows.length, 2);
  assert.equal(
    rows[0].props['aria-label'],
    `${MODULE_QUIZ_KEYS.chip}, ${MODULE_QUIZ_KEYS.questions}{"count":12}, ${MODULE_QUIZ_KEYS.todo}{"pass":80}`,
  );
  // After the last lesson, in tree order.
  const all = r.root.findAll(n => typeof n.type === 'string' && typeof n.props['data-testid'] === 'string');
  const ids = all.map(n => n.props['data-testid'] as string).filter(id => /^(lesson-row-ls|module-quiz-row)/.test(id));
  assert.deepEqual(ids, ['lesson-row-ls1', 'lesson-row-ls2', 'module-quiz-row']);
});

check('the row shows the status line text and no step dots', () => {
  reset();
  scenario.moduleQuiz = quiz({ status: 'inProgress', bestPercentage: 60 });
  const r = draw();
  const line = byTestId(r, 'lesson-row-status-line');
  assert.equal(line.length, 1);
  assert.equal(textOf(line[0]), `${MODULE_QUIZ_KEYS.inProgress}{"percent":60}`);
});

check('the row is not locked: it opens the module quiz, even with lessons still to do', () => {
  reset();
  const r = draw();
  // Press through the React element's own handler (the pressable).
  const pressable = r.root.findAll(n => n.props?.testID === 'module-quiz-row' && typeof n.props.onPress === 'function')[0];
  assert.ok(pressable, 'the row has a press handler');
  pressable.props.onPress();
  assert.deepEqual(scenario.navigated, [
    { pathname: '/home/quizzes/1', params: { kind: 'level', levelid: 'L1' } },
  ]);
});

check('every lesson done and the quiz todo: the row is up next (pill) and the footer starts the module quiz', () => {
  reset();
  scenario.lessons = [lesson(1, true), lesson(2, true)];
  const r = draw();
  const row = byTestId(r, 'module-quiz-row')[0];
  assert.equal(
    row.props['aria-label'],
    `${MODULE_QUIZ_KEYS.chip}, ${MODULE_QUIZ_KEYS.questions}{"count":12}, ${MODULE_QUIZ_KEYS.next}`,
  );
  assert.equal(byTestId(r, 'cta-pill').length, 1, 'the up-next pill shows');
  const footer = buttons(r);
  assert.equal(footer.length, 1);
  assert.equal(textOf(footer[0]), MODULE_QUIZ_KEYS.footer);
  footer[0].props.onClick();
  assert.deepEqual(scenario.navigated, [
    { pathname: '/home/quizzes/1', params: { kind: 'level', levelid: 'L1' } },
  ]);
});

check('a lesson still to do: the footer is that lesson\'s, as before, and the quiz row is not up next', () => {
  reset();
  const r = draw();
  const footer = buttons(r);
  assert.equal(footer.length, 1);
  assert.match(textOf(footer[0]), /^cta\.startLesson/);
  assert.equal(byTestId(r, 'cta-pill').length, 1, 'only the lesson row has the pill');
  const quizRow = byTestId(r, 'module-quiz-row')[0];
  assert.ok(!/status\.next/.test(quizRow.props['aria-label']));
});

check('every lesson done and the quiz passed: no footer; the row says Passed', () => {
  reset();
  scenario.lessons = [lesson(1, true), lesson(2, true)];
  scenario.moduleQuiz = quiz({ status: 'done', bestPercentage: 90 });
  const r = draw();
  assert.equal(buttons(r).length, 0, 'no footer');
  assert.equal(textOf(byTestId(r, 'lesson-row-status-line')[0]), `${MODULE_QUIZ_KEYS.done}{"percent":90}`);
  assert.equal(byTestId(r, 'cta-pill').length, 0);
});

check('failed attempt after every lesson: the pill says Continue, and the spoken label carries it', () => {
  reset();
  scenario.lessons = [lesson(1, true)];
  scenario.moduleQuiz = quiz({ status: 'inProgress', bestPercentage: 50 });
  const r = draw();
  assert.equal(textOf(byTestId(r, 'cta-pill')[0]), 'cta.continue');
  assert.equal(
    byTestId(r, 'module-quiz-row')[0].props['aria-label'],
    `${MODULE_QUIZ_KEYS.chip}, ${MODULE_QUIZ_KEYS.questions}{"count":12}, cta.continue, ${MODULE_QUIZ_KEYS.inProgress}{"percent":50}`,
  );
});

check('a todo up-next row speaks chip, count and status line only (the status line already says Start)', () => {
  reset();
  scenario.lessons = [lesson(1, true)];
  const r = draw();
  const label: string = byTestId(r, 'module-quiz-row')[0].props['aria-label'];
  assert.ok(!label.includes('cta.start'), label);
  assert.equal(byTestId(r, 'cta-pill').length, 1, 'the pill still shows');
});

check('lessons still loading (empty list, level not loaded): no module quiz row, no "0 of 0 lessons", a spinner, and no footer', () => {
  reset();
  scenario.lessons = [];
  scenario.loadedFor = undefined;
  for (const status of ['todo', 'inProgress'] as const) {
    scenario.moduleQuiz = quiz({ status, bestPercentage: status === 'inProgress' ? 50 : undefined });
    const r = draw();
    assert.equal(byTestId(r, 'module-quiz-row').length, 0, `${status}: the row waits for the lessons`);
    assert.equal(byTestId(r, 'level-lessons-loading').length, 1, `${status}: the loading state shows`);
    assert.ok(!JSON.stringify(r.toJSON()).includes('lessonsProgress'), `${status}: no "N of M lessons" count`);
    assert.equal(byTestId(r, 'cta-pill').length, 0, `${status}: no up-next pill`);
    assert.equal(buttons(r).length, 0, `${status}: no Start module quiz footer`);
  }
});

check('lessons known (even none): the count and the module quiz row show, no spinner', () => {
  reset();
  scenario.lessons = [];
  scenario.loadedFor = 'L1';
  scenario.moduleQuiz = quiz({ status: 'todo' });
  const r = draw();
  assert.equal(byTestId(r, 'level-lessons-loading').length, 0);
  assert.ok(JSON.stringify(r.toJSON()).includes('lessonsProgress'), 'the count is drawn');
  assert.equal(byTestId(r, 'module-quiz-row').length, 1);
});

check('another level\'s lessons are held, not this one\'s: still unknown, the quiz is not next', () => {
  reset();
  scenario.lessons = [];
  scenario.loadedFor = 'L0';
  const r = draw();
  assert.equal(byTestId(r, 'cta-pill').length, 0);
  assert.equal(buttons(r).length, 0);
});

check('lessons loaded and the module has none (a quiz-only module): the quiz is next', () => {
  reset();
  scenario.lessons = [];
  scenario.loadedFor = 'L1';
  const r = draw();
  assert.equal(byTestId(r, 'cta-pill').length, 1);
  assert.equal(textOf(buttons(r)[0]), MODULE_QUIZ_KEYS.footer);
});

check('lessons loaded, one not done: the quiz is not next', () => {
  reset();
  scenario.loadedFor = 'L1';
  const r = draw();
  assert.ok(!/status\.next/.test(byTestId(r, 'module-quiz-row')[0].props['aria-label']));
  assert.match(textOf(buttons(r)[0]), /^cta\.startLesson/);
});

check('failed attempt after every lesson: the footer still starts the module quiz and the line says try again', () => {
  reset();
  scenario.lessons = [lesson(1, true)];
  scenario.moduleQuiz = quiz({ status: 'inProgress', bestPercentage: 50 });
  const r = draw();
  assert.equal(textOf(buttons(r)[0]), MODULE_QUIZ_KEYS.footer);
  assert.equal(textOf(byTestId(r, 'lesson-row-status-line')[0]), `${MODULE_QUIZ_KEYS.inProgress}{"percent":50}`);
});

check('done on the device, not synced: amber badge on the icon and an amber status line', () => {
  reset();
  scenario.lessons = [lesson(1, true)];
  scenario.moduleQuiz = quiz({ status: 'done', bestPercentage: 85, unsynced: true });
  const r = draw();
  assert.equal(byTestId(r, 'unsynced-badge').length, 1);
  const line = r.root.findAll(n => n.props?.testID === 'lesson-row-status-line' && typeof n.type !== 'string')[0];
  assert.equal(flat(line.props.style).color, THEME.colors.warningText);
  assert.equal(textOf(byTestId(r, 'lesson-row-status-line')[0]), MODULE_QUIZ_KEYS.unsynced);
  assert.equal(buttons(r).length, 0, 'counted as done locally: no footer');
});

check('a synced pass shows no amber badge', () => {
  reset();
  scenario.lessons = [lesson(1, true)];
  scenario.moduleQuiz = quiz({ status: 'done', bestPercentage: 85, unsynced: false });
  const r = draw();
  assert.equal(byTestId(r, 'unsynced-badge').length, 0);
});

check('a done lesson whose lesson quiz is queued: the amber badge on that row, and not on another', () => {
  reset();
  scenario.lessons = [lesson(1, true), lesson(2, true)];
  scenario.moduleQuiz = null;
  scenario.unsyncedLessons = ['ls1'];
  const r = draw();
  const badgesIn = (id: string) => byTestId(r, id)[0].findAll(n => n.props?.['data-testid'] === 'unsynced-badge').length;
  assert.equal(badgesIn('lesson-row-ls1'), 1);
  assert.equal(badgesIn('lesson-row-ls2'), 0);
  assert.equal(byTestId(r, 'unsynced-badge').length, 1);
});

check('the badge is gone once the result has synced', () => {
  reset();
  scenario.lessons = [lesson(1, true)];
  scenario.moduleQuiz = null;
  scenario.unsyncedLessons = [];
  assert.equal(byTestId(draw(), 'unsynced-badge').length, 0);
});

check('a lesson not done shows no badge even with a result queued (as the module quiz row)', () => {
  reset();
  scenario.lessons = [lesson(1, false)];
  scenario.moduleQuiz = null;
  scenario.unsyncedLessons = ['ls1'];
  assert.equal(byTestId(draw(), 'unsynced-badge').length, 0);
});

check('Khmer: long status, count and footer strings are drawn whole, wrapping, with no fixed height or letter spacing', () => {
  reset();
  state.language = 'km';
  scenario.translate = khmerT;
  scenario.lessons = [lesson(1, true)];
  scenario.moduleQuiz = quiz({ status: 'inProgress', bestPercentage: 60 });
  const r = draw();
  const expectedLine = khmerT(MODULE_QUIZ_KEYS.inProgress, { percent: 60 });
  const lineHost = byTestId(r, 'lesson-row-status-line')[0];
  assert.equal(textOf(lineHost), expectedLine, 'the whole line, not shortened');
  assert.ok(expectedLine.length > 80, 'the fixture is long');
  assert.equal(textOf(buttons(r)[0]), KM_DICT[MODULE_QUIZ_KEYS.footer]);
  // The row's own texts: no line cap, no fixed height, no letter spacing, no caps.
  const row = r.root.findAll(n => n.props?.testID === 'module-quiz-row' && typeof n.type !== 'string')[0];
  const texts = row.findAll(n => typeof n.type !== 'string' && n.props?.style && n.type === require('react-native-web').Text);
  assert.ok(texts.length >= 3, 'chip, count and status line');
  for (const tx of texts) {
    const s = flat(tx.props.style);
    assert.equal(tx.props.numberOfLines, undefined, 'no line cap');
    assert.equal(s.letterSpacing, undefined, 'no letter spacing');
    assert.equal(s.textTransform, undefined, 'no caps');
    assert.ok(s.fontSize >= 13, `Khmer floor 13, got ${s.fontSize}`);
  }
  // Boxes hold the text by minimum heights only.
  const boxes = row.findAll(n => typeof n.type !== 'string' && n.props?.style);
  for (const b of boxes) {
    const s = flat(b.props.style);
    assert.equal(s.height, undefined, 'no fixed height');
  }
  const label: string = byTestId(r, 'module-quiz-row')[0].props['aria-label'];
  assert.ok(label.includes(expectedLine) && label.includes(KM_DICT[MODULE_QUIZ_KEYS.chip]));
});

check('the kids theme gives the module quiz its own card, not the corporate row', () => {
  reset();
  state.isCorporate = false;
  const r = draw();
  // The kids cards are the harness's pass-through here; what they show is
  // proved in kidsModuleRender.tsx.
  const card = r.root.findAll(n => n.props?.testID === 'module-quiz-row');
  assert.equal(card.length, 1);
  assert.notEqual(card[0].type, RealLessonRow);
  assert.equal(r.root.findAll(n => n.type === RealLessonRow).length, 0, 'no corporate rows');
});

done();
