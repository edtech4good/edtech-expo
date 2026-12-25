/**
 * Which picture each kids card shows: the REAL module list, library and module
 * screens drawn over react-native-web (see
 * src/components/ui/__tests__/a11yHarness.ts) with the real lists of
 * constants/CardColor.ts, every picture standing in under its own name.
 *
 * Plain script run by `tsx` (package.json `test:kidspictures`). Exits non-zero
 * on the first failure.
 */
import { assert, check, done, extra, h, isHidden, real, render, services, state, THEME } from '../ui/__tests__/a11yHarness';
import kidsTokens from '../../themes/tokens/kids';

state.isCorporate = false;
Object.assign(THEME, kidsTokens, {
  breakpoints: { DEFAULT_MIN_WIDTH: 768, SIDEBAR_MIN_WIDTH: 1280 },
  layouts: { ...THEME.layouts, tiny: 4, small: 8, medium: 12, large: 16, xlarge: 24 },
  fontSizes: { ...THEME.fontSizes, h4: 28, h6: 20 },
});

// One more card than either list has pictures, so that the wrap shows too.
const COUNT = 9;
const cardsOf = <T,>(make: (n: number) => T): T[] => Array.from({ length: COUNT }, (_, i) => make(i + 1));
const unit = (n: number) => ({
  levelid: `L${n}`,
  levelname: `ថ្នាក់ ${n}`,
  leveldescription: 'ពាក្យថ្មី។',
  gradeid: 'G1',
  textLanguage: { levelname: 'km' },
  lessons: [],
});
const lesson = (n: number) => ({
  lessonid: `ls${n}`,
  lessonname: `មេរៀន ${n}`,
  lessondescription: 'ពាក្យថ្មី។',
  lessonorder: n,
  completed: false,
  textLanguage: { lessonname: 'km' },
});

extra['@/assets'] = {
  __esModule: true,
  Images: new Proxy({}, { get: (_, name) => ({ uri: String(name) }) }),
  Drawings: { NeedsConnection: (p: any) => h('svg', { ...p, id: 'NeedsConnection' }) },
};
extra['@/redux/slices'] = {
  ...(extra['@/redux/slices'] as object),
  getSelectedTheme: () => 'kids',
  getSelectedCourse: () => ({ gradeid: 'G1' }),
  SelectionActions: {},
};
extra['@/utils'] = {
  ...(extra['@/utils'] as object),
  KeyExtractorHelper: (_: unknown, i: number) => String(i),
};
extra['@/transforms/Content'] = { __esModule: true, carryContent: () => ({}) };
const ProgressCard = real('../../ProgressCard');
extra['@/components'] = new Proxy(extra['@/components'] as any, {
  get: (target, name: string) => (name === 'ProgressCard' ? ProgressCard : target[name]),
});
const LIBRARY = {
  // Two grades: the pictures go on counting across them.
  curricula: [
    { curriculumid: 'C1', grades: [{ gradeid: 'G1', levels: cardsOf(unit).slice(0, 2) }, { gradeid: 'G2', levels: cardsOf(unit).slice(2) }] },
  ],
  isLoading: false,
  isEmpty: false,
  isUnavailable: false,
  hasEntry: true,
};
let library = LIBRARY;
Object.assign(services, {
  useFont: require('../../services/hooks/useFont').default,
  useFontForText: () => () => 'f',
  useTypeRole: require('../../services/hooks/useTypeRole').default,
  useUnit: () => ({ fetch: () => undefined, clear: () => undefined, units: cardsOf(unit), selectUnit: async () => undefined }),
  useLibrary: () => library,
  useLevel: () => ({
    fetch: () => undefined,
    clear: () => undefined,
    selectLesson: async () => undefined,
    lessons: cardsOf(lesson),
    lessonsLoadedFor: 'L1',
  }),
  useLevelSteps: () => ({
    stepsFor: () => undefined,
    lessonQuizUnsyncedFor: () => false,
    moduleQuiz: { questionCount: 3, status: 'todo', unsynced: false },
  }),
});

const { ModulePictures, LessonPictures } = require('../../constants/CardColor');
const names = (list: { uri: string }[]) => list.map(p => p.uri);
/** The pictures on the cards of a screen, in order. */
const picturesOn = (path: string): string[] =>
  render(h(require(path).default))
    .root.findAll(n => n.type === 'img' && !!n.props.source?.uri)
    .map(n => n.props.source.uri);
const byPosition = (list: { uri: string }[]) => cardsOf(n => names(list)[(n - 1) % list.length]);

check('the module list: each card has the module picture of its position', () => {
  assert.deepEqual(picturesOn('../../screens/UnitSelection/UnitSelectionScreen'), byPosition(ModulePictures));
});
check('the library: the same module pictures, counted across the grades', () => {
  assert.deepEqual(picturesOn('../../screens/Library/LibraryScreen'), byPosition(ModulePictures));
});
check('the library with no modules: one picture for no connection, another for nothing there', () => {
  for (const [why, name] of [['isUnavailable', 'NeedsConnection'], ['isEmpty', 'NothingHere']]) {
    library = { ...LIBRARY, curricula: [], hasEntry: false, [why]: true };
    const r = render(h(require('../../screens/Library/LibraryScreen').default));
    const pictures = r.root.findAll(n => n.type === 'img' || n.type === 'svg');
    assert.deepEqual(pictures.map(n => n.props.id ?? n.props.source.uri), [name]);
    assert.ok(r.root.findAll(isHidden).some(n => n.findAll(p => p === pictures[0]).length === 1), 'in a hidden box');
  }
  library = LIBRARY;
});
check('a module: each lesson has the lesson picture of its position, and the module quiz has a course animal', () => {
  const shown = picturesOn('../../screens/LevelSelection/LevelSelectionScreen');
  assert.deepEqual(shown.slice(0, COUNT), byPosition(LessonPictures));
  assert.deepEqual(shown.slice(COUNT), ['CharacterFive']);
});

done();
